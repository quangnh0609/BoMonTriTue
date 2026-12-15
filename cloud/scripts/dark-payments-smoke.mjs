// Mock every API request; never modify real payment data.
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage();
 await page.addInitScript(()=>{localStorage.setItem('theme:user:7','dark');localStorage.setItem('theme:active-user','7');});
 await page.route('**/api/**',route=>{
  if(route.request().url().endsWith('/auth'))return route.fulfill({json:{id:7,name:'TEST',admin:true}});
  const {action}=route.request().postDataJSON();
  const data=action==='catalog'?{teams:[],seasons:[],users:[],allUsers:[{id:7,name:'TEST'}]}:action==='payments'?[0,1,2,3].map(i=>({id:i+1,host_id:7,user_id:7,host_name:'Cái TEST',user_name:'Pháp sư TEST',money:i%2?-100000:100000,clear:i<2?0:1,datetime:`2026-12-${i<2?'15':'14'}T12:00:00Z`})) :[];
  return route.fulfill({json:{data}});
 });
 await mkdir('test-results/dark-payments',{recursive:true});
 for(const width of [375,1440]){
  await page.setViewportSize({width,height:900});
  await page.goto('http://localhost:3001/magic.aspx');
  await expect(page.locator('.payment-row')).toHaveCount(4);
  await expect(page.locator('.payment-row').first()).toHaveCSS('background-color','rgb(30, 41, 59)');
  await expect(page.locator('.payment-row.is-cleared').first()).toHaveCSS('background-color','rgb(57, 53, 30)');
  for(const selector of ['.payment-date td','.payment-row td:nth-child(2)','.payment-row td:nth-child(3)','.payment-row .number','.payment-row button']){
   const ratios=await page.locator(selector).evaluateAll(elements=>elements.map(el=>{
    const rgb=value=>value.match(/[\d.]+/g).slice(0,3).map(Number);
    const luminance=value=>rgb(value).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
    let background=el;while(getComputedStyle(background).backgroundColor==='rgba(0, 0, 0, 0)'&&background.parentElement)background=background.parentElement;
    const a=luminance(getComputedStyle(el).color),b=luminance(getComputedStyle(background).backgroundColor);
    return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
   }));
   assert.ok(ratios.every(ratio=>ratio>=4.5),`${selector}: ${ratios.join(', ')}`);
  }
  await page.screenshot({path:`test-results/dark-payments/${width}.png`});
  await page.locator('.payment-row').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog').locator('input').nth(1)).toHaveCSS('color','rgb(226, 232, 240)');
 }
 console.log('PASS: pending/cleared rows, dates, positive/negative money and action icons meet 4.5:1 contrast at mobile/desktop sizes; detail text uses dark theme.');
}finally{await browser.close();}
