import assert from 'node:assert/strict';
import {chromium,expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'msedge'}),headless:true});
const writes=[];
let finishCopy,finishSave;
let copyRequests=0;
const user={id:7,name:'TEST',fullName:'Test',admin:true};
const users=[user,{id:8,name:'MEMBER',fullName:'Member'}];
const rows=[{match:'1',match_name:'Alpha vs Beta',code:'23.O',code_name:'FT. Tài 2.75',money:50000},{match:'1',match_name:'Alpha vs Beta',code:'31.H',code_name:'H1. Alpha +0.50 bàn',money:50000}];
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/**',async route=>{
  if(route.request().url().endsWith('/auth'))return route.fulfill({json:user});
  const b=route.request().postDataJSON();
  if(b.action==='copy'){copyRequests++;await new Promise(resolve=>{finishCopy=resolve;});}
  if(b.action==='copy-save'){writes.push(b);await new Promise(resolve=>{finishSave=resolve;});}
  const data=b.action==='catalog'?{teams:[],seasons:[],users,allUsers:users}:b.action==='copy'?rows:[];
  return route.fulfill({json:{data}});
 });
 await page.goto((process.env.UI_TEST_ORIGIN||'http://127.0.0.1:3001')+'/copybetting.aspx');
 await expect(page.getByRole('combobox',{name:'Chọn học sinh giỏi',exact:true})).toHaveValue('');
 await expect(page.locator('.copy-empty')).toHaveText('Chưa có dữ liệu');
 await page.getByRole('combobox',{name:'Chọn học sinh giỏi',exact:true}).selectOption('8');
 await expect(page.locator('.copy-loading')).toHaveText('Đang tải vé cược… Vui lòng chờ.');
 await expect(page.locator('.copy-loading .import-spinner')).toBeVisible();
 await expect(page.locator('.copy-sheet')).toHaveAttribute('inert','');
 assert.ok(await page.locator('.copy-loading').evaluate(el=>{const r=el.getBoundingClientRect();return r.left===0&&r.top===0&&r.width===innerWidth&&r.height===innerHeight&&getComputedStyle(el).backgroundColor!=='rgba(0, 0, 0, 0)';}));
 await expect.poll(()=>typeof finishCopy).toBe('function');
 finishCopy();finishCopy=undefined;
 await expect(page.locator('.copy-loading')).toHaveCount(0);
 await expect(page.getByRole('textbox',{name:'Tiền vé 2',exact:true})).toHaveValue('50 000');
 await expect(page.getByRole('checkbox',{name:'Chọn vé 2',exact:true})).not.toBeChecked();
 await page.getByRole('button',{name:'Tăng tiền vé 2',exact:true}).click();
 await expect(page.getByRole('textbox',{name:'Tiền vé 2',exact:true})).toHaveValue('100 000');
 await expect(page.getByLabel('Tổng tiền trận 1',{exact:true})).toHaveText('150 000');
 await page.getByRole('button',{name:'Giảm tiền vé 2',exact:true}).click();
 await page.getByRole('checkbox',{name:'Chọn tất cả vé',exact:true}).check();
 await expect(page.locator('.copy-match-head input')).toBeChecked();
 await page.getByRole('checkbox',{name:'Chọn vé 3',exact:true}).uncheck();
 // Switching source must also show loading when old detail rows are visible.
 finishCopy=undefined;
 await page.getByRole('combobox',{name:'Chọn học sinh giỏi',exact:true}).selectOption('7');
 await expect(page.locator('.copy-loading')).toHaveText('Đang tải vé cược… Vui lòng chờ.');
 await expect(page.locator('.copy-summary button')).toBeDisabled();
 await expect(page.locator('[aria-label="Tiền vé 2"]')).toBeDisabled();
 await expect.poll(()=>typeof finishCopy).toBe('function');
 finishCopy();finishCopy=undefined;
 await expect(page.locator('.copy-loading')).toHaveCount(0);
 await page.getByRole('checkbox',{name:'Chọn vé 2',exact:true}).check();
 await page.locator('.copy-summary').getByRole('button',{name:'Chép bài',exact:true}).click();
 await expect.poll(()=>writes.length).toBe(1);
 await expect(page.locator('.copy-loading')).toHaveText('Đang lưu vé cược… Vui lòng chờ.');
 await expect.poll(()=>typeof finishSave).toBe('function');
 finishSave();
 await expect(page.locator('.copy-loading')).toHaveCount(0);
 await expect(page.getByRole('combobox',{name:'Chọn học sinh giỏi',exact:true})).toHaveValue('');
 await expect(page.locator('.copy-empty')).toHaveText('Chưa có dữ liệu');
 assert.equal(copyRequests,2,'successful save must not reload the previous source');
 assert.deepEqual(writes[0].details,[{match:'1',code:'23.O',money:'50000'}]);
 await mkdir('test-results/copy',{recursive:true});
 for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  if(viewport.width<1024)await expect.poll(()=>page.locator('aside').isHidden()).toBe(true);
  await expect(page.locator('.copy-summary').getByRole('button',{name:'Chép bài',exact:true})).toBeInViewport();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  assert.ok(await page.locator('.copy-matches').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await page.screenshot({path:`test-results/copy/${viewport.width}.png`});
 }
 assert.deepEqual(errors,[]);
 console.log('PASS: copy selectors, unchecked defaults, money steppers, totals, selected-only save, desktop/mobile layout. All APIs mocked.');
}finally{await browser.close();}
