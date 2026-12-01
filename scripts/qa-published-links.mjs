import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const origin='https://celticmusic-nagoya.github.io/';
const artist=origin+'yuki-vael/';
const routes=[
 {name:'Glendalough JP',url:origin+'glendalough/',out:'footer a',back:true},
 {name:'Glendalough EN',url:origin+'glendalough/en/',out:'a',back:false},
 {name:'Banna Beag',url:origin+'banna-beag/',out:'footer a',back:true}
];
const browser=await chromium.launch();
const evidence=[];
await mkdir('live-qa',{recursive:true});
async function arrive(page,url){
 const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000});
 assert(response?.ok(),'HTTP failure '+url);assert.equal(new URL(page.url()).href,url);
 return response.status();
}
async function follow(page,link,url){
 assert.equal(await link.count(),1,'ambiguous or missing '+url);
 const result=await Promise.all([page.waitForURL(url,{waitUntil:'domcontentloaded',timeout:45000}),link.click()]);
 assert.equal(page.url(),url);
}
try{
 for(const width of [390,1440]){
  const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'});
  try{
   for(const route of routes){
    const page=await context.newPage();
    try{
     const status=await arrive(page,route.url);
     await follow(page,page.locator(route.out+'[href="'+artist+'"]'),artist);
     assert.equal(await page.locator('#hero-title').textContent().then(t=>t.trim()),'YukiVael');
     assert.equal(await page.locator('#catalog').evaluate(e=>JSON.parse(e.textContent).length),7);
     if(route.back){
      const link=page.locator('#activities a[href="'+route.url+'"]');
      await follow(page,link,route.url);
     }
     const result={width,site:route.name,http:status,toArtist:'PASS',return:route.back?'PASS':'not a separate artist destination'};
     evidence.push(result);console.log('RECIPROCAL_CLICK_PASS '+JSON.stringify(result));
     await page.screenshot({path:'live-qa/'+width+'-'+route.name.replaceAll(' ','-')+'.png',animations:'disabled'});
    }finally{await page.close();}
   }
  }finally{await context.close();}
 }
}finally{
 await browser.close();
 await writeFile('live-qa/results.json',JSON.stringify(evidence,null,2)+'\n');
}
assert.equal(evidence.length,6);
console.log('ALL_PUBLISHED_RECIPROCAL_ROUTES_PASS');
