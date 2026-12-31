import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'msedge'}),headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[],requests={};
 page.on('pageerror',error=>errors.push(error.message));
 const user={id:7,name:'TEST',admin:true},other={id:8,name:'SOURCE'};
 const rows=Array.from({length:1000},(_,i)=>({match:String(Math.floor(i/10)+1),code:`23.${i%10}`,code_name:'FT. Tài bàn 2.75',match_name:'Alpha vs Beta',money:50000}));
 await page.route('**/api/**',route=>{
  if(route.request().url().endsWith('/auth'))return route.fulfill({json:user});
  const {action}=route.request().postDataJSON();requests[action]=(requests[action]||0)+1;
  return route.fulfill({json:{data:action==='catalog'?{teams:[],seasons:[],users:[user,other],allUsers:[user,other]}:action==='copy'?rows:action==='copy-save'?[{msg:'Đã lưu'}]:[]}});
 });
 await page.goto((process.env.UI_TEST_ORIGIN||'http://127.0.0.1:3001')+'/copybetting.aspx');
 const source=page.getByRole('combobox',{name:'Chọn học sinh giỏi',exact:true});
 await expect(source).toBeEnabled();
 for(let cycle=0;cycle<3;cycle++){
  await source.selectOption('8');
  await expect(page.locator('.copy-loading')).toHaveCount(0);
  await expect(page.locator('.copy-match-head,.copy-list .wager-cell')).toHaveCount(1100);
  const before={...requests};
  await page.evaluate(()=>{window.copyMutations=0;window.copyObserver=new MutationObserver(records=>window.copyMutations+=records.length);window.copyObserver.observe(document.querySelector('.copy-sheet'),{subtree:true,childList:true,attributes:true,characterData:true});});
  await page.waitForTimeout(1500);
  assert.deepEqual(requests,before,'idle screen must not make repeated API calls');
  assert.equal(await page.evaluate(()=>{window.copyObserver.disconnect();return window.copyMutations}),0,'idle copy sheet must stop mutating DOM');
  const button=page.getByRole('button',{name:'Tăng tiền vé 2',exact:true});
  for(let i=0;i<5;i++)await button.click();
  await page.getByRole('checkbox',{name:'Chọn vé 2',exact:true}).check();
  await page.locator('.copy-summary').getByRole('button',{name:'Chép bài',exact:true}).click();
  await expect(source).toHaveValue('');
  await expect(page.locator('.copy-empty')).toHaveCount(1);
 }
 assert.equal(requests.copy,3);assert.equal(requests['copy-save'],3);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({rowsPerLoad:1000,cycles:3,idleDomMutations:0,requests,errors}));
}finally{await browser.close()}
