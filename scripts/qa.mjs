import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile,mkdir } from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const original=JSON.parse(await readFile('manifest.json','utf8'));
for(const [file,meta] of Object.entries(original)){
  if(['index.html','style.css','app.js','README.md'].includes(file))continue;
  const data=await readFile(file);
  assert.equal(data.length,meta.bytes,file);
  assert.equal(createHash('sha256').update(data).digest('hex'),meta.sha256,file);
}
const browser=await chromium.launch();await mkdir('qa-results',{recursive:true});
try{
for(const width of [320,390,768,1024,1440]){
 const page=await browser.newPage({viewport:{width,height:900},reducedMotion:'reduce'});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 assert((await page.goto('http://127.0.0.1:8765/yuki-vael/')).ok());
 await page.evaluate(async()=>{await document.fonts.ready;for(const i of document.images){i.loading='eager';await i.decode();}});
 assert.equal(await page.locator('h1').count(),1);
 const type=await page.locator('.hero h1').evaluate(e=>{const s=getComputedStyle(e),r=e.getBoundingClientRect(),p=e.parentElement.getBoundingClientRect();return {font:s.fontFamily,weight:s.fontWeight,size:parseFloat(s.fontSize),fits:r.left>=p.left-1&&r.right<=p.right+1&&e.scrollWidth<=e.clientWidth+1};});
 assert(type.font.includes('Georgia')&&type.weight==='400'&&type.size<=138&&type.fits,'hero typography '+JSON.stringify(type));
 console.log('HERO_TYPE '+width+' '+JSON.stringify(type));
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width);
 const catalog=await page.locator('#catalog').evaluate(e=>JSON.parse(e.textContent));
 assert.equal(catalog.length,7);assert.equal(await page.locator('.track-button').count(),7);
 for(const href of await page.locator('a[href^="#"]').evaluateAll(a=>a.map(x=>x.getAttribute('href'))))assert.equal(await page.locator(href).count(),1,href);
 await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
 const violations=await page.evaluate(async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}})).violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)})));
 assert.deepEqual(violations,[],'axe '+width);
 await page.screenshot({path:'qa-results/site-'+width+'.png',fullPage:true,animations:'disabled'});
 if(width===390){
  await page.locator('#featured-play').click();
  await page.waitForFunction(()=>!document.querySelector('audio').paused&&document.querySelector('audio').currentTime>0.08);
  await page.locator('#featured-play').click();assert(await page.locator('audio').evaluate(a=>a.paused));
  for(let i=0;i<7;i++){
   await page.locator('.track-button').nth(i).click();
   await page.waitForFunction(()=>!document.querySelector('audio').paused&&document.querySelector('audio').currentTime>0.08);
   assert.equal(await page.locator('#now-title').textContent(),catalog[i].title);
   await page.locator('.track-button').nth(i).click();assert(await page.locator('audio').evaluate(a=>a.paused));
  }
  await page.locator('[data-filter=BATTLE]').click();assert.equal(await page.locator('.track:visible').count(),2);
  await page.locator('[data-filter=all]').click();assert.equal(await page.locator('.track:visible').count(),7);
  await page.locator('#repeat').check();assert(await page.locator('audio').evaluate(a=>a.loop));
  await page.locator('#credits summary').first().click();assert(await page.locator('#credits details').first().evaluate(d=>d.open));
 }
 assert.deepEqual(errors,[]);await page.close();console.log('VIEWPORT_PASS '+width);
}
}finally{await browser.close();}
console.log('EDITORIAL_QA_PASS media=7');
