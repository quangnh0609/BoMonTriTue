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
   tickets:[{rowBold:'1',match:'',ticket_name:'Minh Anh',money:100,money_win:95,rowColor:'#FF3333'},
     {rowBold:'1',match:'M1',ticket_name:'Arsenal vs Chelsea',money:100,money_win:95,rowColor:'#0099FF'},
     ...Array.from({length:28},(_,i)=>({match:'M1',code:'11',ticket:String(i),ticket_name:'Arsenal vs Chelsea · Tài '+i,money:100,fee:5,money_win:[95,-100,0][i%3],result_name:['Thắng','Thua',''][i%3]}))]
  };
  await page.setViewportSize({width,height:800});
  await page.route('**/api/**',r=>r.fulfill({json:r.request().url().endsWith('/auth')?{id:7,name:'Demo',admin:showFee,showFee}:{data:data[r.request().postDataJSON().action]??[]}}));
  await page.goto((process.env.BMT_TEST_URL||'http://127.0.0.1:3072')+'/matches.aspx');
  const nav=page.locator(width<1024?'.mobile-dock':'aside');
  const check=async(name:string)=>{
    await expect(page.locator('.page-title')).toHaveCount(0);
    await expect(page.locator('.filter-toggle')).toBeVisible();
    await page.screenshot({path:test.info().outputPath(name+'.png')});
    expect(await page.locator('.match-card,.ticket-ledger').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1))).toBe(true);
  };
  const checkTools=async(count:number)=>{
    const tools=page.locator('.fixture-tools button');
    await expect(tools).toHaveCount(count);
    const actions=page.locator('.match-card').first().locator('.actions button');
    await expect(actions).toHaveText(['Vé cược','Cược','Kết quả','Sao chép','Sửa','Xóa']);
    for(const buttons of [tools,actions]){
      const boxes=await buttons.evaluateAll(items=>items.map(el=>{
        const box=el.getBoundingClientRect();
        return {x:box.x,y:box.y,width:box.width,end:box.right,overflow:el.scrollWidth-el.clientWidth};
      }));
      expect(boxes.filter(b=>b.width<=0||b.end>width||Math.abs(b.y-boxes[0].y)>=1||b.overflow>1)).toEqual([]);
    }
    await expect(actions.nth(4)).toBeEnabled({enabled:showFee});
    await expect(actions.nth(5)).toBeEnabled({enabled:showFee});
    await page.locator('.toggle-groups').click();
    await expect(page.locator('.match-card')).toHaveCount(0);
    await page.locator('.toggle-groups').click();
    await expect(page.locator('.match-card').first()).toBeVisible();
    await page.locator('.filter-toggle').click();
    await expect(page.locator('.filter-body')).toBeVisible();
    await page.locator('.filter-toggle').click();
  };
  await expect(page.locator('.football-info').first().locator('h4')).toHaveText(['Hiệp 1','Hiệp 2','Cả trận']);
  await expect(page.locator('.football-info').first()).toContainText('+0.25');
  await check('football');
  await checkTools(4);
  await nav.getByText('Esport',{exact:true}).click();
  await expect(page.locator('.esport-games h4')).toHaveText(['Game 1','Game 3','BO x']);
  await expect(page.locator('.esport-games')).toContainText('26.5');
  await check('esport');
  await checkTools(3);
  await nav.getByText('Vé cược',{exact:true}).click();
  const ledger=page.locator('.ticket-ledger');
  await expect(ledger.locator('tbody tr')).toHaveCount(30);
  await expect(ledger.locator('.ticket-fee,.ticket-fee-col,.ticket-mobile-fee')).toHaveCount(0);
  await expect(ledger.locator('thead th')).toHaveText(['','Vé cược','Tiền','Lãi/Lỗ']);
  await expect(ledger.locator('tbody tr').nth(4)).toContainText('Chờ');
  const colors=()=>ledger.locator('tr.ledger-total').evaluateAll(rows=>rows.map(r=>getComputedStyle(r).backgroundColor));
  expect(new Set(await colors()).size).toBe(2);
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
  expect(new Set(await colors()).size).toBe(2);
 });
}
