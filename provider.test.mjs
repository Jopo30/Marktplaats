import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalize,validate,search,listingImage} from './provider.mjs';
test('only displays trusted HTTPS listing pictures',()=>{
  assert.equal(listingImage({imageUrls:['//images.marktplaats.com/photo.jpg']}),'https://images.marktplaats.com/photo.jpg');
  assert.equal(listingImage({pictures:[{largeUrl:'https://evil.example/photo.jpg'}]}),null);
  assert.equal(listingImage({pictures:[{largeUrl:'http://images.marktplaats.com/photo.jpg'}]}),null);
  assert.equal(listingImage({}),null);
});
const listing=(id='m123',extra={})=>({itemId:id,date:new Date().toISOString(),title:'Makita',description:'Gebruikt',priceInfo:{priceType:'FIXED',priceCents:10000},location:{distanceMeters:10000,cityName:'Harlingen'},...extra});
test('validates category hierarchy and sends category-only searches',async()=>{
  const input={query:'',postcode:'8861AA',maxPrice:250,categoryId:239,subcategoryId:241};
  assert.throws(()=>validate({...input,categoryId:1}));
  assert.throws(()=>validate({...input,categoryId:'invalid'}));
  assert.throws(()=>validate({...input,categoryId:0}));
  await search(input,async url=>{
    assert.equal(url.searchParams.get('l1CategoryId'),'239');
    assert.equal(url.searchParams.get('l2CategoryId'),'241');
    assert.equal(url.searchParams.get('query'),'');
    return {ok:true,status:200,json:async()=>({listings:[]})};
  });
});
test('rejects invalid input before fetching',()=>{
  assert.throws(()=>validate({query:'Makita',postcode:'',maxPrice:250}));
  assert.throws(()=>validate({query:'Makita',postcode:'8861AA',maxPrice:-1}));
});
test('deduplicates and excludes defects, unknown prices, distant and unknown locations',()=>{
  const items=[listing(),listing(),listing('m2',{description:'werkt niet'}),listing('m3',{priceInfo:{priceType:'BID',priceCents:100}}),listing('m4',{location:{distanceMeters:100001}}),listing('m5',{location:{}}),listing('m6',{description:'Radio gaat ineens niet meer aan'})];
  assert.equal(normalize({listings:items},250).length,1);
  assert.equal(normalize({listings:[listing()]},50).length,0);
  assert.throws(()=>normalize({unexpected:[]},250));
});
test('sends distance and condition filters and does not retry blocked requests',async()=>{
  let calls=0;
  await assert.rejects(search({query:'Makita',postcode:'8861 AA',maxPrice:250},async url=>{
    calls++;assert.equal(url.searchParams.get('distanceMeters'),'100000');
    assert.equal(url.searchParams.get('sortBy'),'OPTIMIZED_DATE');
    assert.equal(url.searchParams.get('postcode'),'8861AA');
    assert.equal(url.searchParams.get('attributesById[]'),'32');
    return {status:403,ok:false};
  }),/beperkt/);
  assert.equal(calls,1);
});

test('only accepts verifiable publication timestamps within 48 hours',()=>{
  const now=Date.parse('2026-12-06T12:00:00Z');
  const items=[listing('m1',{date:'2026-12-04T12:00:00Z'}),listing('m2',{date:'2026-12-04T11:59:59Z'}),listing('m3',{date:null}),listing('m4',{date:'Vandaag'}),listing('m5',{date:'2026-12-06T12:00:01Z'}),listing('m6',{date:'2026-12-06T11:00:00Z'})];
  assert.deepEqual(normalize({listings:items},250,now).map(x=>x.id),['m1','m6']);
});
