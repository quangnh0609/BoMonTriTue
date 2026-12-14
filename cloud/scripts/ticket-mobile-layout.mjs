import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const user={id:7,name:'TEST',admin:true,showFee:false};
 const tickets=[{user_id:7,match:'1',code:'',ticket_name:'Manchester United ⚔ Wolverhampton Wanderers',rowBold:'1',rowColor:'#0099FF',money:1500,money_win:800},{user_id:7,match:'1',code:'23',ticket:'O',ticket_name:'Cả trận · Tài bàn 2.75',money:500,money_win:450,result_name:'Thắng',rowColor:'#FFFFFF',textColor:'#009900',clear:0},{user_id:7,match:'1',code:'33',ticket:'H',ticket_name:'Hiệp 1 · Manchester United +0.5 bàn',money:1000,money_win:350,result_name:'Thắng',rowColor:'#FFFFE0',textColor:'#009900',clear:1}];
 await page.route('**/api/**',route=>{const req=route.request();if(req.url().endsWith('/auth'))return route.fulfill({json:user});const b=req.postDataJSON();return route.fulfill({json:{data:b.action==='catalog'?{teams:[],seasons:[],users:[user],allUsers:[user]}:b.action==='tickets'?tickets:[]}})});
 await page.goto('http://127.0.0.1:3001/tickets.aspx');
 await page.locator('.ticket-ledger tbody tr').first().waitFor();
 await mkdir('test-results/ticket-mobile',{recursive:true});
 await page.screenshot({path:'test-results/ticket-mobile/after.png',fullPage:true});
 for(const fee of [false,true]){
  user.showFee=fee;
  for(const width of [320,375,390,430,1024]){
   await page.setViewportSize({width,height:844});
   await page.reload();
   await page.locator('.ticket-ledger tbody tr').first().waitFor();
   await expect(page.locator('.ticket-ledger thead')).toBeVisible();
   const overflow=await page.locator('.ticket-ledger').evaluate(el=>el.scrollWidth>el.clientWidth);
   assert.equal(overflow,false,`table overflow ${width} fee=${fee}`);
   const sizes=await page.locator('.ticket-ledger td.number:visible').evaluateAll(els=>els.map(el=>[el.scrollWidth,el.clientWidth]));
   assert.ok(sizes.every(([scroll,client])=>scroll<=client),`amount overflow ${width} fee=${fee}`);
   await page.screenshot({path:`test-results/ticket-mobile/${width}-fee-${fee}.png`,fullPage:true});
   await page.getByRole('button',{name:'Bộ lọc',exact:true}).click();
   assert.equal(await page.locator('main').evaluate(el=>el.scrollWidth>el.clientWidth),false);
   await page.locator('input[name="dateFrom"]').fill('2026-12-01');
   await page.locator('input[name="dateTo"]').fill('2026-12-14');
   await expect(page.locator('.filter-dates .legacy-date-input').first().locator('input').last()).toHaveValue('01/12/2026');
   const dateSizes=await page.locator('.filter-dates input').evaluateAll(els=>els.map(el=>({width:el.getBoundingClientRect().width,parent:el.parentElement.getBoundingClientRect().width})));
   assert.ok(dateSizes.every(s=>s.width<=s.parent+1),`date field overflow at ${width}`);
   await page.screenshot({path:`test-results/ticket-mobile/filter-${width}-fee-${fee}.png`,fullPage:true});
  }
 }
 for(const width of [320,375,390,430,1024]){
  await page.setViewportSize({width,height:844});
  await page.goto('http://127.0.0.1:3001/matches.aspx');
  await page.getByRole('button',{name:'Thêm trận',exact:true}).click();
  const fields=await page.locator('.dialog.match-save .form-grid>.field').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,right:r.right}}));
  assert.equal(fields.length,4);
  assert.equal(fields[0].y,fields[1].y);
  assert.equal(fields[2].y,fields[3].y);
  assert.ok(fields[2].y>fields[0].y);
  assert.ok(fields[1].x>fields[0].x);
  assert.equal(await page.locator('.dialog.match-save .popup-fields').evaluate(el=>el.scrollWidth>el.clientWidth),false);
 }
 console.log('Ticket layouts and two-column match form passed at five viewport widths');
}finally{await browser.close()}
