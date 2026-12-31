import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
const fullName='Nguyễn Thị Minh Anh '+ 'Tên dài '.repeat(8).trim();
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'msedge'}),headless:true});
try{
 const page=await browser.newPage();let userId=7,releaseAuth;
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.route('**/api/**',async route=>{
  if(route.request().url().endsWith('/auth')){
   await new Promise(resolve=>{releaseAuth=resolve;});
   return route.fulfill(userId?{json:{id:userId,name:'TEST',fullName:userId===7?fullName:' ',admin:userId===7}}:{status:401,json:{error:'Unauthorized'}});
  }
  const {action}=route.request().postDataJSON();
  return route.fulfill({json:{data:action==='catalog'?{teams:[],seasons:[],users:[],allUsers:[]}:[]}});
 });
 await page.addInitScript(()=>{
  if(!localStorage.getItem('theme:user:7')){
   localStorage.setItem('theme:user:7','dark');
   localStorage.setItem('theme:user:8','light');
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
 const label=page.locator('.account strong');
 await expect(label).toHaveText(fullName);
 await expect(label).toHaveAttribute('title',fullName);
 for(const width of [1280,320]){
  await page.setViewportSize({width,height:800});
  if(width<1024)await page.locator('.mobile-dock').getByText('Thêm').click();
  assert.ok(await label.evaluate(el=>el.clientWidth>0 && el.scrollWidth>el.clientWidth && getComputedStyle(el).textOverflow==='ellipsis'));
  assert.ok(await page.locator('.account').evaluate(el=>el.scrollWidth<=el.clientWidth));
  await expect(page.locator('.logout')).toBeInViewport();
 }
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
 await expect(label).toHaveText('TEST');
 userId=null;releaseAuth=undefined;await page.reload();
 await expect.poll(()=>Boolean(releaseAuth)).toBe(true);releaseAuth();
 await expect.poll(()=>page.evaluate(()=>localStorage.getItem('theme:active-user'))).toBe(null);
 assert.deepEqual(errors,[]);
 console.log('PASS: dark theme before auth, no light animation frames after refresh, separate account preferences, expired session cleanup, no hydration errors.');
}finally{await browser.close();}
