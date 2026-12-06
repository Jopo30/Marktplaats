const form=document.querySelector('#search'),status=document.querySelector('#status'),results=document.querySelector('#results'),button=document.querySelector('#submit');
const euro=value=>new Intl.NumberFormat('nl-NL',{style:'currency',currency:'EUR'}).format(value);
const category=document.querySelector('#category'),subcategory=document.querySelector('#subcategory');
let categories=[];
fetch('/categories.json').then(r=>{if(!r.ok)throw Error();return r.json();}).then(data=>{
  categories=data.categories;
  for(const item of categories)category.add(new Option(item.name,item.id));
  category.disabled=false;
}).catch(()=>{document.querySelector('#category-status').textContent='Categorieën laden mislukt. Vernieuw de pagina of zoek op zoekterm.';});
category.addEventListener('change',()=>{
  subcategory.replaceChildren(new Option('Alle subcategorieën','0'));
  const selected=categories.find(c=>String(c.id)===category.value);
  for(const item of selected?.children || [])subcategory.add(new Option(item.name,item.id));
  subcategory.disabled=!selected;
});
const login=document.querySelector('#login'),dashboard=document.querySelector('#dashboard'),loginStatus=document.querySelector('#login-status');
function showSession(authenticated){
  login.hidden=authenticated;dashboard.hidden=!authenticated;
  if(!authenticated){currentListings=[];document.querySelector('#coverage-count').textContent='';results.replaceChildren();document.querySelector('#count').textContent='';status.textContent='Nog niet gezocht.';}
}
fetch('/api/session').then(r=>r.json()).then(d=>showSession(d.authenticated)).catch(()=>{loginStatus.textContent='Verbinding mislukt. Vernieuw de pagina.';});
document.querySelector('#login-form').addEventListener('submit',async event=>{
  event.preventDefault();const submit=document.querySelector('#login-submit'),password=document.querySelector('#password');
  submit.disabled=true;loginStatus.textContent='Inloggen…';
  try{
    const response=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:password.value,remember:document.querySelector('#remember').checked})});
    const data=await response.json();if(!response.ok)throw new Error(data.error);
    password.value='';loginStatus.textContent='';showSession(true);
  }catch(error){loginStatus.textContent=error.message;}finally{submit.disabled=false;}
});
document.querySelector('#logout').addEventListener('click',async()=>{
  try{
    const response=await fetch('/api/logout',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
    if(!response.ok)throw new Error('Uitloggen mislukt.');
    showSession(false);loginStatus.textContent='Je bent uitgelogd.';
  }catch(error){status.textContent=error.message;}
});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
let currentListings=[];
const sort=document.querySelector('#sort'),comparable=document.querySelector('#comparable'),empty=document.querySelector('#empty');
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=text;return node;};
function externalLink(text,url,cls){const a=el('a',cls,text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
fetch('/api/models').then(r=>{if(!r.ok)throw Error();return r.json();}).then(data=>{
  for(const model of data.models){const chip=el('button','',model);chip.type='button';chip.setAttribute('aria-pressed','false');chip.addEventListener('click',()=>{
    document.querySelector('#query').value='Makita '+model;
    category.value='239';category.dispatchEvent(new Event('change'));subcategory.value='0';
    for(const other of document.querySelectorAll('#model-chips button'))other.setAttribute('aria-pressed',String(other===chip));
    status.textContent='Model '+model+' geselecteerd. Klik op Zoek advertenties.';
  });document.querySelector('#model-chips').append(chip);}
}).catch(()=>{document.querySelector('#model-chips').textContent='Modeloverzicht tijdelijk niet beschikbaar.';});
function renderListings(){
  results.replaceChildren();
  const matched=currentListings.filter(item=>item.newPrice?.amount!=null).length;
  document.querySelector('#coverage-count').textContent=currentListings.length?matched+' van '+currentListings.length+' met prijsvergelijking':'';
  let items=currentListings.filter(item=>!comparable.checked || item.newPrice?.amount!=null);
  if(sort.value==='price')items.sort((a,b)=>a.price-b.price);
  if(sort.value==='distance')items.sort((a,b)=>a.distanceKm-b.distanceKm);
  if(sort.value==='comparison')items.sort((a,b)=>Number(b.newPrice?.amount!=null)-Number(a.newPrice?.amount!=null));
  document.querySelector('#count').textContent='('+items.length+')';empty.hidden=items.length>0;
  if(!items.length){empty.querySelector('h3').textContent='Nog geen passende vondst.';empty.querySelector('p').textContent=comparable.checked?'Geen resultaten met een vergelijkbare nieuwprijs. Kies eventueel een model bij de beschikbare prijsreferenties of zet het prijsfilter uit.':'Probeer een andere zoekterm, categorie of een hoger budget.';}
  for(const item of items){
    const ref=item.newPrice,known=ref?.amount!=null;
    const article=el('article','product-card'),media=el('div','product-media'),body=el('div','card-body');
    const fallback=el('span','no-photo','Geen foto beschikbaar');media.append(fallback);
    if(item.imageUrl){const img=el('img');img.src=item.imageUrl;img.alt=item.title;img.loading='lazy';img.referrerPolicy='no-referrer';img.addEventListener('load',()=>{fallback.hidden=true;},{once:true});img.addEventListener('error',()=>{img.remove();fallback.hidden=false;},{once:true});media.append(img);}
    media.append(el('span','badge'+(known?' matched':''),known?'Winkelreferentie beschikbaar':'Uitvoering controleren'));
    body.append(el('h3','',item.title),el('p','location',item.city+' · '+item.distanceKm.toFixed(1)+' km · '+new Date(item.publishedAt).toLocaleString('nl-NL')));
    const row=el('div','price-row'),ask=el('div','price-column'),retail=el('div','price-column secondary');
    ask.append(el('span','','Vraagprijs'),el('strong','',euro(item.price)));
    retail.append(el('span','','Indicatieve nieuwprijs'),el('strong',known?'':'unknown',known?euro(ref.amount):'Niet beschikbaar'));
    row.append(ask,retail);body.append(row);
    if(known){
      body.append(el('p','difference'+(ref.difference<0?' above':''),ref.difference>=0?euro(ref.difference)+' ('+ref.percentage+'%) onder de winkelreferentie':euro(-ref.difference)+' boven de winkelreferentie'));
      body.append(externalLink(ref.shop+' · '+ref.sku+' ↗',ref.url,'source-link'));
      body.append(el('p','comparison-note','Losse machine · incl. btw, excl. verzending. Geraadpleegd '+new Date(ref.checkedAt+'T12:00:00').toLocaleDateString('nl-NL')+'. Geen live laagste prijs of winstschatting.'));
    }else{
      body.append(el('p','comparison-note',ref?.reason || 'Geen gecontroleerde winkelreferentie voor deze uitvoering.'));
      body.append(externalLink('Zelf een winkelprijs opzoeken ↗','https://www.google.com/search?q='+encodeURIComponent(item.title+' nieuw kopen prijs'),'source-link'));
    }
    const details=el('details','card-details');details.append(el('summary','','Beschrijving & aandachtspunten'),el('p','',item.description),el('p','','Controleer werking, uitvoering en meegeleverde accessoires bij de verkoper. De advertentietekst kan onvolledig zijn.'));
    body.append(details,externalLink('Bekijk advertentie ↗',item.url,'listing-link'));article.append(media,body);results.append(article);
  }
}
sort.addEventListener('change',renderListings);comparable.addEventListener('change',renderListings);
form.addEventListener('submit',async event=>{
  event.preventDefault();button.disabled=true;button.textContent='Even zoeken…';status.dataset.error='false';status.textContent='Advertenties ophalen…';
  try{
    const response=await fetch('/api/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:document.querySelector('#query').value,categoryId:Number(category.value),subcategoryId:Number(subcategory.value),postcode:document.querySelector('#postcode').value,maxPrice:Number(document.querySelector('#budget').value)}),signal:AbortSignal.timeout(20000)});
    const data=await response.json();
    if(response.status===401){showSession(false);loginStatus.textContent='Je sessie is verlopen. Log opnieuw in.';}
    if(!response.ok)throw Error(data.error||'Ophalen mislukt.');
    currentListings=data.listings;renderListings();
    status.textContent=(data.cached?'Uit de cache':'Opgehaald')+' · '+new Date(data.fetchedAt).toLocaleString('nl-NL')+' · Maximaal 50 kandidaten bekeken · geplaatst in de afgelopen 48 uur.';
  }catch(error){status.dataset.error='true';status.textContent=error.message+(currentListings.length?' De vorige zoekresultaten staan hieronder.':'');}
  finally{button.disabled=false;button.textContent='Zoek advertenties →';}
});
