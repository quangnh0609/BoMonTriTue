import {test,expect} from '@playwright/test';
test.use({launchOptions:{executablePath:process.env.CHROMIUM_PATH}});

for(const width of [320,390,1280]){
 test('Sports screens '+width,async({page})=>{
  const showFee=width!==390;
  const fixture={match:'M1',home:'Arsenal',way:'Chelsea',season:'Premier League',status:2,time:'2099-01-01T18:30:00',host_name:'Minh Anh',h1_goal_over_under:1.25,ft_goal_over_under:2.75,h1_goal_handicap:0,ft_goal_handicap:-0.5,ft_euro_home:1.8,h2_card_handicap:0.25};
  const data:Record<string,unknown>={
   catalog:{teams:[],seasons:[],users:[],allUsers:[]},
   matches:[fixture,{...fixture,match:'M2',home:'Manchester United',way:'Wolverhampton Wanderers'}],
   esports:[{match_id:'E1',home:'T1',way:'Gen.G',season:'LCK',status:2,match_time:fixture.time,host_name:'Minh Anh'}],
   'esport-detail':[{game_no:1,ou_line:26.5,hc_line:-3.5,minute_line:31},{game_no:3,ou_line:25},{game_no:6,ou_line:2.5}],
   tickets:Array.from({length:30},(_,i)=>({match:'M1',code:'11',ticket:String(i),ticket_name:'Arsenal vs Chelsea · Tài '+i,money:100,fee:5,money_win:[95,-100,0][i%3],result_name:['Thắng','Thua',''][i%3]}))
  };
  await page.setViewportSize({width,height:800});
  await page.route('**/api/**',r=>r.fulfill({json:r.request().url().endsWith('/auth')?{id:7,name:'Demo',admin:showFee,showFee}:{data:data[r.request().postDataJSON().action]??[]}}));
  await page.goto((process.env.BMT_TEST_URL||'http://127.0.0.1:3062')+'/matches.aspx');
  const nav=page.locator(width<1024?'.mobile-dock':'aside');
  const check=async(name:string)=>{
    await expect(page.locator('.page-title')).toHaveCount(0);
    await expect(page.locator('.filter-toggle')).toBeVisible();
    await page.screenshot({path:test.info().outputPath(name+'.png')});
    expect(await page.locator('.match-card,.ticket-ledger').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1))).toBe(true);
  };
  await expect(page.locator('.odds-matrix')).toHaveCount(2);
  await expect(page.locator('.odds-matrix').first()).toContainText('+0.25');
  await check('football');
  await page.locator('.match-more summary').first().click();
  await expect(page.locator('.match-more .copy-action').first()).toBeVisible();
  await expect(page.locator('.match-more .danger')).toHaveCount(showFee?2:0);
  await nav.getByText('Esport',{exact:true}).click();
  await expect(page.locator('.series dl')).toContainText('26.5');
  await check('esport');
  await page.getByText('Game 3',{exact:true}).click();
  await expect(page.locator('.series dl')).toContainText('25');
  await page.getByText('BO x',{exact:true}).click();
  await expect(page.locator('.series dl')).toContainText('2.5');
  await nav.getByText('Vé cược',{exact:true}).click();
  const ledger=page.locator('.ticket-ledger');
  await expect(ledger.locator('tbody tr')).toHaveCount(30);
  await expect(ledger.locator('th.ticket-fee')).toHaveCount(showFee?1:0);
  await expect(ledger.locator('tbody tr').nth(2)).toContainText('Chờ');
  await check('tickets');
  const header=ledger.locator('thead');
  const top=(await header.boundingBox())!.y;
  expect(await ledger.evaluate(el=>{el.scrollTop=200;return el.scrollTop;})).toBeGreaterThan(0);
  expect(Math.abs((await header.boundingBox())!.y-top)).toBeLessThan(2);
  await page.locator('.filter-toggle').click();
  await expect(page.getByText('Tổng cộng',{exact:true})).toBeVisible();
  if(width<1024)await nav.getByText('Thêm').click();
  await page.locator('.theme-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 });
}
