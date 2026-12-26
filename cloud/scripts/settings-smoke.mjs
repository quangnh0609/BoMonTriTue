// Only the UI bundle comes from the site. All account and cutoff operations are mocked.
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';

async function checkStickyHeader(page){
 const box=page.locator('.settings-panel .table-scroll:visible');
 await box.scrollIntoViewIfNeeded();
 const result=await box.evaluate(el=>{
  const header=el.querySelector('th'),row=el.querySelector('tbody tr');
  const top=node=>node.getBoundingClientRect().top;
  const before=top(header),first=top(row);
  el.scrollTop=120;
  const delta={header:before-top(header),body:first-top(row)};
  el.scrollTop=0;
  return delta;
 });
 assert.ok(result.body>0 && Math.abs(result.header)<=1,JSON.stringify(result));
}

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try {
 for(const width of [390,1440]) for(const admin of [true,false]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const user={id:7,name:'TEST',fullName:'Tester',admin};
  const writes=[];
  await page.route('**/api/**',route=>{
   const req=route.request();
   if(req.url().endsWith('/auth'))return route.fulfill({json:user});
   const action=req.postDataJSON()?.action;
   if(['account-password','cutoff-save'].includes(action))writes.push(req.postDataJSON());
   const data=action==='settings'?{
    accounts:admin?[user,{id:8,name:'MEMBER'},...Array.from({length:35},(_,i)=>({id:i+9,name:'User'+i}))]:[user],
    cutoffs:admin?[{id:1,cutoff_at:'2026-07-20T12:00:00Z',note:'Initial'},...Array.from({length:19},(_,i)=>({id:i+2,note:'History '+i}))]:[]
   }:action==='catalog'?{teams:[],allUsers:[user],seasons:[],users:[user]}:[];
   return route.fulfill({json:{data}});
  });
  await page.goto(new URL('/settings.aspx',process.env.UI_TEST_ORIGIN||'http://127.0.0.1:3001').href);
  const button=name=>page.getByRole('button',{name,exact:true});
  const key=button('Đổi mật khẩu TEST');
  await expect(key).toBeVisible();
  await expect(button('Đổi mật khẩu MEMBER')).toHaveCount(admin?1:0);
  const tab=button('Cấu hình mốc');
  await expect(tab).toHaveCount(admin?1:0);
  await expect(page.locator('.cutoff-settings')).toBeHidden();
  if(admin){
   await checkStickyHeader(page);
   await tab.click();
   await expect(key).toBeHidden();
   await expect(page.getByText('Initial',{exact:true})).toBeVisible();
   await checkStickyHeader(page);
   await page.locator('input[name=note]').fill('Draft');
   await button('Danh sách user').click();
   await tab.click();
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await button('Khai báo mốc mới').click();
   await expect(page.getByRole('status').filter({hasText:'Đã khai báo'})).toBeVisible();
   assert.equal(writes.at(-1).note,'Draft');
   await button('Danh sách user').click();
  }
  await key.click();
  for(const name of ['currentPass','newPass','confirmPass'])
   await page.locator('input[name='+name+']').fill(name==='currentPass'?'Current123!':'Next123!');
  await button('CẬP NHẬT').click();
  await expect(page.getByRole('dialog')).toBeHidden();
  assert.equal(writes.at(-1).user_id,7);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log('PASS',width,{admin});
  await page.close();
 }
} finally {await browser.close();}
