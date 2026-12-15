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
 for(const width of [375,768,1440]){
  await page.setViewportSize({width,height:900});
  await page.goto('http://127.0.0.1:3001/matches.aspx');
  await expect(page.locator('.football-period')).toHaveCount(2);
  await expect(page.locator('.football-odd')).toHaveCount(18);
  assert.equal(await page.locator('.football-info').evaluate(el=>el.scrollWidth>el.clientWidth),false);
  await expect(page.locator('.football-odd dd').filter({hasText:'2.75'})).toHaveCount(1);
  await page.screenshot({path:`test-results/layout/matches-${width}.png`,fullPage:true});
  await page.goto('http://127.0.0.1:3001/home.aspx');
  await expect(page.locator('.ranking tbody tr')).toHaveCount(10);
  const layout=await page.evaluate(()=>{const q=s=>document.querySelector(s),r=q('.ranking').getBoundingClientRect(),u=q('.upcoming').getBoundingClientRect(),scroll=q('.ranking .table-scroll'),rows=[...q('.ranking tbody').children];return {rankingBottom:r.bottom,upcomingBottom:u.bottom,rankingTop:r.top,height:innerHeight,scrollHeight:scroll.clientHeight,firstRowHeight:rows[0].getBoundingClientRect().height,head:q('.ranking thead').getBoundingClientRect().height,overflow:q('.home-grid').scrollWidth>q('.home-grid').clientWidth};});
  assert.equal(layout.overflow,false);
  assert.ok(layout.rankingBottom<=layout.height+1,JSON.stringify(layout));
  assert.ok(layout.rankingTop>=layout.upcomingBottom,JSON.stringify(layout));
  assert.ok(Math.abs(layout.scrollHeight-(layout.head+6*layout.firstRowHeight))<=2,JSON.stringify(layout));
  await page.screenshot({path:`test-results/layout/home-${width}.png`,fullPage:true});
 }
 console.log('PASS: grouped match details and bottom ranking with six visible rows at 375, 768 and 1440px.');
}finally{await browser.close();}
