import assert from 'node:assert/strict';
import {chromium,expect} from '@playwright/test';
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'msedge'}),headless:true});
const writes=[];
let finishCopy,finishSave;

const user={id:7,name:'TEST',fullName:'Test',admin:true};
const users=[user,{id:8,name:'MEMBER',fullName:'Member'}];
const rows=[{match:'1',match_name:'Alpha vs Beta',code:'23.O',code_name:'FT. Tài 2.75',money:50000},{match:'1',match_name:'Alpha vs Beta',code:'31.H',code_name:'H1. Alpha +0.50 bàn',money:50000}];
rows.push({...rows[0],code:"23.U",code_name:"FT. Xỉu 2.75",source_code:"23.O",money:0},{...rows[1],code:"31.W",code_name:"Beta",source_code:"31.H",money:0});
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/**',async route=>{
  if(route.request().url().endsWith('/auth'))return route.fulfill({json:user});
  const b=route.request().postDataJSON();
  if(b.action==='copy'){await new Promise(resolve=>{finishCopy=resolve;});}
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
 const cells=page.locator('.copy-match .wager-cell');
 await expect(cells).toHaveCount(4);
 await expect(cells.nth(0)).toContainText('Xỉu');
 await expect(cells.nth(1)).toContainText('Tài');
 await page.getByLabel('Chọn tất cả vé').check();
 const choices=()=>cells.locator('input[type=checkbox]').evaluateAll(list=>list.map(input=>input.checked));
 assert.deepEqual(await choices(),[false,true,true,false]);
 await page.getByLabel('Chọn vé 2',{exact:true}).check();
 await page.getByLabel('Chọn vé 5',{exact:true}).check();
 assert.deepEqual(await choices(),[true,false,false,true]);
 await page.locator('.copy-summary button').click();
 await expect.poll(()=>writes.length).toBe(1);
 assert.deepEqual(writes[0].details.map(r=>[r.code,Number(r.money)]),[['23.U',50000],['31.W',50000]]);
 finishSave();
 assert.deepEqual(errors,[]);
 console.log('OK');
}finally{await browser.close();}
