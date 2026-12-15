import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage();
 const user={id:7,name:'TEST',admin:true};
 const match={match:'fixture-1',status:2,season:'PREMIER',season_name:'Premier League',home:'Manchester United',way:'Wolverhampton Wanderers',host_name:'TEST',time:'2026-12-16T20:00:00Z',h1_goal_over_under:1.25,ft_goal_over_under:2.75,h1_goal_handicap:0,ft_goal_handicap:-0.5,ft_euro_home:1.95,ft_euro_draw:3.2,ft_euro_way:4.1};
 await page.route('**/api/**',route=>{if(route.request().url().endsWith('/auth'))return route.fulfill({json:user});const {action}=route.request().postDataJSON();const data=action==='catalog'?{teams:[],seasons:[],users:[user],allUsers:[user]}:action==='standings'?Array.from({length:10},(_,i)=>({name:`Player ${i+1}`,money_win:10000,balance:200000})):action==='home'?Array.from({length:15},(_,i)=>({...match,match:String(i)})):action==='matches'?[match]:[];return route.fulfill({json:{data}});});
 await mkdir('test-results/layout',{recursive:true});
 for(const width of [320,375,768,1440]){
  await page.setViewportSize({width,height:900});
  await page.goto('http://127.0.0.1:3001/matches.aspx');
  await expect(page.locator('.football-period')).toHaveCount(2);
  await expect(page.locator('.football-odd')).toHaveCount(18);
  const buttons=await page.locator('.match-card>.actions button').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {y:r.y,width:r.width,overflow:el.scrollWidth>el.clientWidth};}));
  assert.equal(buttons.length,5);
  assert.ok(buttons.every(button=>Math.abs(button.y-buttons[0].y)<1&&Math.abs(button.width-buttons[0].width)<1&&!button.overflow));
  assert.ok(await page.locator('.match-card').evaluate(el=>el.querySelector('.actions').getBoundingClientRect().bottom<=el.querySelector('.football-info').getBoundingClientRect().top));
  const colors=await page.locator('.football-info').evaluate(el=>{const selectors=['.football-season','.football-time','.football-teams h3','.football-period h4','.football-market h5','.football-odd dd'];return [getComputedStyle(el).color,...selectors.map(selector=>getComputedStyle(el.querySelector(selector)).color)];});
  assert.ok(colors.every(color=>color===colors[0]));
  await expect(page.locator('.football-host')).toHaveText('Cái: TEST');
  const markets=await page.locator('.football-market dl').evaluateAll(els=>els.map(el=>[...el.children].map(child=>{const box=child.getBoundingClientRect();return {y:box.y,width:box.width};})));
  assert.deepEqual(markets.map(items=>items.length),[2,2,2,3,2,2,2,3]);
  assert.ok(markets.every(items=>items.every(item=>Math.abs(item.y-items[0].y)<1&&Math.abs(item.width-items[0].width)<1)));
  const badgeLayout=await page.locator('.football-badges').evaluate(el=>{const status=el.querySelector('.football-status').getBoundingClientRect(),host=el.querySelector('.football-host').getBoundingClientRect();return host.top>=status.bottom&&Math.abs(host.right-status.right)<1;});
  assert.ok(badgeLayout);
  assert.equal(await page.locator('.football-info').evaluate(el=>el.scrollWidth>el.clientWidth),false);
  await expect(page.locator('.football-odd dd').filter({hasText:'2.75'})).toHaveCount(1);
  await page.screenshot({path:`test-results/layout/matches-${width}.png`,fullPage:true});
  await page.goto('http://127.0.0.1:3001/home.aspx');
  await expect(page.locator('.bet-item .football-header')).toHaveCount(15);
  await expect(page.locator('.bet-item .football-periods,.bet-item .football-status')).toHaveCount(0);
  await expect(page.locator('.bet-item .football-host').first()).toHaveText('Cái: TEST');
  await expect(page.locator('.bet-item .football-teams h3').first()).toHaveText('Manchester United');
  await expect(page.locator('.bet-item button').first()).toHaveText('Cược');
  await expect(page.locator('.ranking tbody tr')).toHaveCount(10);
  await expect(page.locator('.ranking tbody td').first()).toHaveCSS('font-size','16px');
  await expect(page.locator('.ranking th').first()).toHaveCSS('font-size','16px');
  const layout=await page.evaluate(()=>{const q=s=>document.querySelector(s),r=q('.ranking').getBoundingClientRect(),u=q('.upcoming').getBoundingClientRect(),scroll=q('.ranking .table-scroll'),rows=[...q('.ranking tbody').children];return {rankingBottom:r.bottom,upcomingBottom:u.bottom,rankingTop:r.top,height:innerHeight,scrollHeight:scroll.clientHeight,firstRowHeight:rows[0].getBoundingClientRect().height,head:q('.ranking thead').getBoundingClientRect().height,overflow:q('.home-grid').scrollWidth>q('.home-grid').clientWidth};});
  assert.equal(layout.overflow,false);
  assert.ok(layout.rankingBottom<=layout.height+1,JSON.stringify(layout));
  assert.ok(layout.rankingTop>=layout.upcomingBottom,JSON.stringify(layout));
  assert.ok(Math.abs(layout.scrollHeight-(layout.head+6*layout.firstRowHeight))<=2,JSON.stringify(layout));
  await page.screenshot({path:`test-results/layout/home-${width}.png`,fullPage:true});
 }
 console.log('PASS: grouped match details and bottom ranking with six visible rows at 375, 768 and 1440px.');
}finally{await browser.close();}
