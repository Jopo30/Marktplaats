// Search protocol: PonClick/marktplaats-mcp (MIT), commit 3923ab2aadef47ed2af6ee3b51a9ff3863cb250e.
// See LICENSE-PonClick. This adapter does not run an MCP server.
import {comparison} from './prices.mjs';
import catalog from './categories.json' with {type:'json'};
export function listingImage(item){
  try{
    const raw=item.pictures?.[0]?.largeUrl || item.pictures?.[0]?.mediumUrl || item.imageUrls?.[0];
    if(!raw)return null;
    const url=new URL(raw.startsWith('//')?'https:'+raw:raw);
    return url.protocol==='https:' && ['images.marktplaats.com','mp.images.icas.io'].includes(url.hostname)?url.href:null;
  }catch{return null;}
}
export function validate(input) {
  const query = String(input.query || '').trim();
  const postcode = String(input.postcode || '').replace(/\s/g, '').toUpperCase();
  const maxPrice = Number(input.maxPrice ?? 250);
  const categoryId=Number(input.categoryId || 0),subcategoryId=Number(input.subcategoryId || 0);
  if(!Number.isInteger(categoryId)||!Number.isInteger(subcategoryId))throw new Error('Ongeldige categorie.');
  const category=catalog.categories.find(c=>c.id===categoryId);
  if(categoryId && !category)throw new Error('Kies een geldige categorie.');
  if(subcategoryId && !category?.children.some(c=>c.id===subcategoryId))throw new Error('Kies een subcategorie binnen de gekozen categorie.');
  if ((!query && !categoryId) || query.length > 80) throw new Error('Vul een zoekterm in of kies een categorie (maximaal 80 tekens).');
  if (!/^[1-9][0-9]{3}[A-Z]{2}$/.test(postcode)) throw new Error('Vul een volledige Nederlandse postcode in.');
  if (!Number.isFinite(maxPrice) || maxPrice <= 0 || maxPrice > 10000) throw new Error('Kies een aankoopbudget tussen 1 en 10000 euro.');
  return {query, postcode, maxPrice,categoryId,subcategoryId};
}
export const MAX_AGE_MS=48*60*60*1000;
export function publicationTime(item,now=Date.now()){
  const raw=item.date ?? item.creationDate ?? item.createdAt ?? item.publicationDate;
  if(typeof raw!=='string')return null;
  // Only accept an explicit timestamp with timezone; ambiguous dates are excluded.
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw))return null;
  const time=Date.parse(raw);
  return Number.isFinite(time)&&time<=now&&now-time<=MAX_AGE_MS?time:null;
}
export function normalize(data, maxPrice, now=Date.now()) {
  if (!Array.isArray(data.listings)) throw new Error('De gegevensbron geeft een onbekend antwoord.');
  const seen = new Set();
  return data.listings.flatMap(item => {
    const id = item.itemId, distance = item.location?.distanceMeters, cents = item.priceInfo?.priceCents;
    const text = (item.title || '') + ' ' + (item.description || '');
    const condition = item.attributes?.find(a => a.key === 'condition')?.value || '';
    if (!/^m\d+$/.test(id || '') || seen.has(id)) return [];
    const published=publicationTime(item,now);
    if(published===null)return [];
    seen.add(id);
    if (!Number.isFinite(distance) || distance < 0 || distance > 100000) return [];
    if (item.priceInfo?.priceType !== 'FIXED' || !Number.isFinite(cents) || cents <= 0 || cents > maxPrice * 100) return [];
    if (/defect|werkt niet|werkt.{0,12}niet meer|niet werkend|reparatie|voor onderdelen|gaat.{0,20}niet.{0,12}aan|kapot|doet.{0,12}niet|ongetest/i.test(text + ' ' + condition)) return [];
    if (/te huur|huurprijs|verhuur|gezocht|reeds verkocht/i.test(text)) return [];
    return [{id,publishedAt:new Date(published).toISOString(),title:String(item.title || ''),description:String(item.description || ''),price:cents/100,
      city:String(item.location?.cityName || ''),distanceKm:distance/1000,condition,imageUrl:listingImage(item),
      url:'https://link.marktplaats.nl/' + id,assessment:'Werking controleren',valuation:'Onvoldoende prijsdata voor winstberekening'}];
  });
}
export async function search(input, fetcher = fetch) {
  const {query,postcode,maxPrice,categoryId,subcategoryId} = validate(input);
  const url = new URL('https://www.marktplaats.nl/lrp/api/search');
  url.search = new URLSearchParams({query,postcode,distanceMeters:'100000',limit:'50',offset:'0',
    searchInTitleAndDescription:'true',viewOptions:'list-view',sortBy:'OPTIMIZED_DATE',sortOrder:'DECREASING',
    'attributesById[]':'32','attributeRanges[]':'PriceCents:0:' + maxPrice*100});
  if(categoryId)url.searchParams.set('l1CategoryId',String(categoryId));
  if(subcategoryId)url.searchParams.set('l2CategoryId',String(subcategoryId));
  const response = await fetcher(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000),redirect:'error'});
  if ([403,429].includes(response.status)) throw new Error('Marktplaats beperkt de toegang. Er wordt niet automatisch opnieuw geprobeerd.');
  if (!response.ok) throw new Error('Gegevens ophalen mislukt (' + response.status + ').');
  return {source:'Marktplaats website (onofficiële proef)',fetchedAt:new Date().toISOString(),
    listings:normalize(await response.json(),maxPrice).map(item=>({...item,newPrice:comparison(item)})),
    note:'Maximaal 50 zoekresultaten beoordeeld; alleen advertenties tot 48 uur oud met bekende plaatsingstijd, vaste prijzen en bekende afstanden. Werking is niet geverifieerd.'};
}
