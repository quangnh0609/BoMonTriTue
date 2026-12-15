import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage();let userId=7,releaseAuth;
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/api/**',async route=>{
  if(route.request().url().endsWith('/auth')){
   await new Promise(resolve=>{releaseAuth=resolve;});
   return route.fulfill(userId?{json:{id:userId,name:'TEST',admin:true}}:{status:401,json:{error:'Unauthorized'}});
  }
  const {action}=route.request().postDataJSON();
  return route.fulfill({json:{data:action==='catalog'?{teams:[],seasons:[],users:[],allUsers:[]}:[]}});
 });
 await page.addInitScript(()=>{
  if(!localStorage.getItem('theme:user:7')){
   localStorage.setItem('theme:user:7','dark');
   localStorage.setItem('theme:active-user','7');
  }
  window.themeFrames=[];
  const record=()=>{window.themeFrames.push(document.documentElement.dataset.theme);requestAnimationFrame(record);};
  requestAnimationFrame(record);
 });
 const origin=process.env.UI_TEST_ORIGIN||'http://localhost:3001';
 await page.goto(origin);
 await expect.poll(()=>Boolean(releaseAuth)).toBe(true);
 // Assert the theme while authentication is still blocked, before hydration can restore it.
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 await expect(page.locator('body')).toContainText('Đang tải');
 releaseAuth();await expect(page.locator('.theme-toggle')).toHaveAttribute('aria-pressed','true');
 releaseAuth=undefined;await page.reload();
 await expect.poll(()=>Boolean(releaseAuth)).toBe(true);
 await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
 releaseAuth();await expect(page.locator('.theme-toggle')).toHaveAttribute('aria-pressed','true');
 assert.ok((await page.evaluate(()=>window.themeFrames)).every(theme=>theme==='dark'));
 // Another account must restore its own preference, and logout clears the pre-paint user.
 userId=8;releaseAuth=undefined;await page.reload();
 await expect.poll(()=>Boolean(releaseAuth)).toBe(true);releaseAuth();
 await expect(page.locator('.theme-toggle')).toHaveAttribute('aria-pressed','false');
 await expect.poll(()=>page.evaluate(()=>localStorage.getItem('theme:active-user'))).toBe('8');
 userId=null;releaseAuth=undefined;await page.reload();
 await expect.poll(()=>Boolean(releaseAuth)).toBe(true);releaseAuth();
 await expect.poll(()=>page.evaluate(()=>localStorage.getItem('theme:active-user'))).toBe(null);
 assert.deepEqual(errors,[]);
 console.log('PASS: dark theme before auth, no light animation frames after refresh, separate account preferences, expired session cleanup, no hydration errors.');
}finally{await browser.close();}
