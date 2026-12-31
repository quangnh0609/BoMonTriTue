import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
async function checkMarketColumns(container){
 const labels=container.locator('.football-odd .odd-label');
 await expect(labels).toHaveText(['O/U','H','H','O/U','O/U','H']);
 assert.ok(await labels.evaluateAll(items=>items.every(item=>{
   const cell=item.closest('.football-odd');
   const number=cell.querySelector('dd').getBoundingClientRect();
   const box=cell.getBoundingClientRect();
   return item.getBoundingClientRect().bottom<=number.top&&Math.abs(number.left+number.width/2-box.left-box.width/2)<1;
 })));
 const [full,rightOnly,leftOnly]=await container.locator('.football-period').first().locator('dl').evaluateAll(rows=>
   rows.map(row=>Array.from(row.children,cell=>cell.getBoundingClientRect().toJSON())));
 for(const [actual,expected] of [[rightOnly[0],full[1]],[leftOnly[0],full[0]]]){
   assert.ok(Math.abs(actual.x-expected.x)<1);
   assert.ok(Math.abs(actual.width-expected.width)<1);
 }
}
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage();
 const user={id:7,name:'TEST',admin:true};
 const match={match:'fixture-1',status:2,season:'PREMIER',season_name:'Premier League',home:'Manchester United',way:'Wolverhampton Wanderers',host_name:'TEST',time:'2026-12-16T20:00:00Z',h1_conner_handicap:0.5,h1_card_over_under:1.5,h1_card_handicap:null,h1_goal_over_under:1.25,ft_goal_over_under:2.75,h1_goal_handicap:0,ft_goal_handicap:-0.5,ft_euro_home:1.95,ft_euro_draw:3.2,ft_euro_way:4.1};
 await page.route('**/api/**',route=>{if(route.request().url().endsWith('/auth'))return route.fulfill({json:user});const {action}=route.request().postDataJSON();const data=action==='catalog'?{teams:[],seasons:[],users:[user],allUsers:[user]}:action==='standings'?Array.from({length:10},(_,i)=>({name:`Player ${i+1}`,money_win:10000,balance:200000})):action==='home'?Array.from({length:15},(_,i)=>({...(i===12?{}:match),bet_print_type:i===14?'esport':i===13?'champion':'match',match:String(i)})):action==='matches'?[match]:action==='tickets'?Array.from({length:31},(_,i)=>({ticket_name:'Ticket '+(i+1),ticket:String(i),money:100,money_win:0})):[];return route.fulfill({json:{data}});});
 await mkdir('test-results/layout',{recursive:true});
 for(const width of [320,375,768,1440]){
  await page.setViewportSize({width,height:900});
  await page.goto('http://127.0.0.1:3001/matches.aspx');
  await expect(page.locator('.football-period')).toHaveCount(2);
  await expect(page.locator('.football-odd')).toHaveCount(9);
  await checkMarketColumns(page);
  const buttons=await page.locator('.match-card>.actions button').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {y:r.y,width:r.width,overflow:el.scrollWidth>el.clientWidth};}));
  assert.equal(buttons.length,6);
  await expect(page.locator('.match-card>.actions .bet')).toHaveText('Cược');
  assert.ok(buttons.every(button=>Math.abs(button.y-buttons[0].y)<1&&Math.abs(button.width-buttons[0].width)<1&&!button.overflow));
  assert.ok(await page.locator('.match-card').evaluate(el=>el.querySelector('.actions').getBoundingClientRect().bottom<=el.querySelector('.football-info').getBoundingClientRect().top));
  const colors=await page.locator('.football-info').evaluate(el=>{const selectors=['.football-season','.football-time','.football-teams h3','.football-period h4','.football-market h5','.football-odd dd'];return [getComputedStyle(el).color,...selectors.map(selector=>getComputedStyle(el.querySelector(selector)).color)];});
  assert.ok(colors.every(color=>color===colors[0]));
  await expect(page.locator('.football-host')).toHaveText('Cái: TEST');
  const markets=await page.locator('.football-market dl').evaluateAll(els=>els.map(el=>[...el.children].map(child=>{const box=child.getBoundingClientRect();return {y:box.y,width:box.width};})));
  assert.deepEqual(markets.map(items=>items.length),[2,1,1,2,3]);
  assert.ok(markets.every(items=>items.every(item=>Math.abs(item.y-items[0].y)<1&&Math.abs(item.width-items[0].width)<1)));
  const badgeLayout=await page.locator('.football-badges').evaluate(el=>{const status=el.querySelector('.football-status').getBoundingClientRect(),host=el.querySelector('.football-host').getBoundingClientRect();return host.top>=status.bottom&&Math.abs(host.right-status.right)<1;});
  assert.ok(badgeLayout);
  assert.equal(await page.locator('.football-info').evaluate(el=>el.scrollWidth>el.clientWidth),false);
  await expect(page.locator('.football-odd dd').filter({hasText:'2.75'})).toHaveCount(1);
  await page.screenshot({path:`test-results/layout/matches-${width}.png`,fullPage:true});
  await page.goto('http://127.0.0.1:3001/home.aspx');
  await expect(page.locator('.bet-item .football-periods')).toHaveCount(12);
  const fixture=page.locator('.bet-item').first();
  await expect(fixture.locator('.football-period')).toHaveCount(2);
  await expect(fixture.locator('.football-odd')).toHaveCount(9);
  await checkMarketColumns(fixture);
  await expect(fixture.locator('.football-odd dd').filter({hasText:'2.75'})).toHaveCount(1);
  await expect(page.locator('.bet-item .football-header')).toHaveCount(15);
  await expect(page.locator('.bet-item .football-status')).toHaveCount(0);
  await expect(page.locator('.bet-item .football-host').first()).toHaveText('Cái: TEST');
  await expect(page.locator('.bet-item .football-teams h3').first()).toHaveText('Manchester United');
  await expect(page.locator('.bet-item button').first()).toHaveText('Cược');
  if(await page.locator('.ranking-chart').count())await page.locator('.ranking-heading button').click();
  await expect(page.locator('.ranking tbody tr')).toHaveCount(10);
  await expect(page.locator('.ranking tbody td').first()).toHaveCSS('font-size','16px');
  await expect(page.locator('.ranking th').first()).toHaveCSS('font-size','16px');
  const layout=await page.evaluate(()=>{const q=s=>document.querySelector(s),r=q('.ranking').getBoundingClientRect(),u=q('.upcoming').getBoundingClientRect(),scroll=q('.ranking .table-scroll'),rows=[...q('.ranking tbody').children];return {rankingBottom:r.bottom,upcomingBottom:u.bottom,rankingTop:r.top,height:innerHeight,scrollHeight:scroll.clientHeight,firstRowHeight:rows[0].getBoundingClientRect().height,head:q('.ranking thead').getBoundingClientRect().height,overflow:q('.home-grid').scrollWidth>q('.home-grid').clientWidth};});
  assert.equal(layout.overflow,false);
  if(width>=1024){assert.ok(layout.rankingBottom<=layout.height+1);assert.ok(layout.rankingTop<layout.upcomingBottom);}else{assert.ok(layout.rankingTop>=layout.upcomingBottom);assert.ok(Math.abs(layout.scrollHeight-(layout.head+6*layout.firstRowHeight))<=2);}
  await page.screenshot({path:`test-results/layout/home-${width}.png`,fullPage:true});
  const tickets=page.locator('.home-tickets');
  assert.ok((await tickets.boundingBox()).y>=layout.rankingBottom);
  await tickets.scrollIntoViewIfNeeded();
  await expect(tickets.getByLabel('Người dùng')).toHaveValue('7');
  const request=page.waitForRequest(req=>req.method()==='POST'&&req.postDataJSON()?.action==='tickets'&&req.postData().includes('"-1"'));
  await tickets.getByLabel('Người dùng').selectOption('-1');
  await request;
  const ledger=tickets.locator('tbody tr');
  await expect(ledger).toHaveCount(30);
  const header=tickets.locator('thead th').first();
  const initialTop=(await header.boundingBox()).y;
  await tickets.locator('.ticket-ledger').evaluate(el=>{el.scrollTop=200;});
  assert.ok(await tickets.locator('.ticket-ledger').evaluate(el=>el.scrollTop>0));
  assert.ok(Math.abs((await header.boundingBox()).y-initialTop)<1);
  await tickets.getByRole('button',{name:'Sau →'}).click();
  await expect(ledger).toHaveCount(1);
  await expect(ledger.first()).toContainText('Ticket 31');
  await tickets.getByLabel('Kết quả').selectOption('1');
  await expect(ledger).toHaveCount(30);
  await expect(tickets.getByRole('button',{name:'← Trước'})).toBeDisabled();
 }
 console.log('PASS: grouped match details and responsive ranking at 375, 768 and 1440px.');
}finally{await browser.close();}
