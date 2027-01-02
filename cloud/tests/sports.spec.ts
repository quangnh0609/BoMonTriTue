import {test,expect} from '@playwright/test';
test.use({launchOptions:{executablePath:process.env.CHROMIUM_PATH}});

for(const width of [320,390,1280]){
 test('Sports screens '+width,async({page})=>{
  const showFee=width!==390;
  const fixture={match:'M1',home:'Arsenal',way:'Chelsea',season:'Premier League',status:2,time:'2099-01-01T18:30:00',host_name:'Minh Anh',h1_goal_over_under:1.25,ft_goal_over_under:2.75,h1_goal_handicap:0,ft_goal_handicap:-0.5,ft_euro_home:1.8,h2_card_handicap:0.25};
  const data:Record<string,unknown>={
   catalog:{teams:[],seasons:[],users:[],allUsers:[{id:7,name:"Demo"}]},
   'ticket-codes':['11.H','11.W','21.O','21.U','41.D','41.H','41.W','12.H','12.W'].map((code,i)=>({code,code_name:(i<7?'H1. ':'H2. ')+['Wolverhampton Wanderers -0.5','Chelsea +0.5','Tài 1.25','Xỉu 1.25','Hòa','Arsenal','Chelsea','Arsenal','Chelsea'][i]})),
   matches:[fixture,{...fixture,match:'M2',home:'Manchester United',way:'Wolverhampton Wanderers'}],
   esports:[{match_id:'E1',home:'T1',way:'Gen.G',season:'LCK',status:2,match_time:fixture.time,host_name:'Minh Anh'}],
   'esport-detail':[{game_no:1,ou_line:26.5,hc_line:-3.5,minute_line:31},{game_no:2,ou_line:null,ou_over_win:0.9,hc_line:' ',hc_way_win:0.9},
    {game_no:3,ou_line:25,ou_under_win:0.85,hc_line:0,hc_home_win:0.95,minute_over_win:0.9,dragon_hc_way_win:0.9,first_home_win:1.1},
    {game_no:4,dragon_ou_line:'',dragon_ou_under_win:0.9},{game_no:6,ou_line:-0.75,hc_line:0.5,ou_over_win:0.9,ou_under_win:0.9,hc_home_win:0.9,hc_way_win:0.9,minute_line:33,minute_under_win:0.9,win_home_win:1.2}],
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
  await page.locator('.match-card').first().getByRole('button',{name:'Cược',exact:true}).click();
  const popup=page.locator('.dialog.ticket');
  await expect(popup.locator('.wager-pair')).toHaveCount(4);
  await expect(popup.locator('.wager-pair').nth(2).locator('strong')).toHaveText(['Arsenal','Chelsea','Hòa']);
  await popup.getByLabel('Tăng tiền 11.H').click();
  await popup.getByLabel('Tăng tiền 11.W').click();
  await popup.getByLabel('Tăng tiền 21.O').click();
  await expect(popup.locator('output')).toHaveText('2 vé 100 000 đ');
  await expect(popup.locator('[name="money:11.H"]')).toHaveValue('0');
  await page.screenshot({path:test.info().outputPath('pairs.png')});
  expect(await popup.locator('.ticket-options,.wager-cell,.money-stepper').evaluateAll(els=>els.every(el=>el.scrollWidth<=el.clientWidth+1))).toBe(true);
  await popup.locator('.cancel').click();
  await nav.getByText('Esport',{exact:true}).click();
  await expect(page.locator('.esport-games h4')).toHaveText(['Game 1','Game 3','BO x']);
  await expect(page.locator('.esport-games')).toContainText('26.5');
  const cards=page.locator('.esport-games .football-period');
  await expect(cards.nth(1).locator('dt')).toHaveText(['Tài kill','Chấp kill · T1','Mạng đầu · T1','Tổng kill · Xỉu','Chấp kill · T1']);
  await expect(cards.nth(1).locator('dd')).toHaveText(['25','0','1.1','0.85','0.95']);
  await expect(cards.last().locator('dt')).toHaveText(['Tài game','Chấp game · T1']);
  await expect(cards.last().locator('dd')).toHaveText(['-0.75','+0.5']);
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

for(const width of [320,390,1280])test('Esport home and entry '+width,async({page})=>{
 const user={id:7,name:'Member',fullName:'Member',admin:false};
 const match={match_id:'E1',home:'T1',way:'Gen.G',season:'LCK',match_time:'2099-01-01T18:30:00',created_by:8,status:2};
 const data:Record<string,unknown>={
  catalog:{teams:[],seasons:[],users:[user],allUsers:[user]},
  home:[{...match,bet_print_type:'esport',match:'E1',time:match.match_time}],
  esports:[match,{...match,match_id:'E2',status:1}],
  'esport-detail':[{game_no:1,ou_line:26.5,minute_under_win:0.9},{game_no:6,ou_line:2.5,hc_line:0.5,ou_over_win:0.9,hc_home_win:0.9}],
  'ticket-codes':[{code:'G1.OU.O',code_name:'Game 1. Tài 26.5',money:0}],
  'ticket-save':[{msg:'Đã lưu'}]
 };
 const writes:unknown[]=[];
 await page.route('**/api/**',route=>{
  if(route.request().url().endsWith('/auth'))return route.fulfill({json:user});
  const body=route.request().postDataJSON();
  if(body.action==='ticket-save')writes.push(body);
  return route.fulfill({json:{data:data[body.action]??[]}});
 });
 await page.setViewportSize({width,height:840});
 const base=process.env.BMT_TEST_URL||'http://127.0.0.1:3072';
 for(const [path,selector] of [['home','.upcoming .bet-item'],['esports','.status-2.match-card']]){
  await page.goto(base+'/'+path+'.aspx');
  const card=page.locator(selector);
  await expect(card.locator('.esport-games h4')).toHaveText(['Game 1','BO x']);
  await expect(card.locator('.esport-games dd')).toHaveText(['26.5','2.5','+0.5']);
  expect(await card.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await page.screenshot({path:test.info().outputPath(path+'-odds.png')});
  if(path==='esports')await expect(page.locator('.status-1.match-card .bet')).toBeDisabled();
  await card.getByRole('button',{name:'Cược',exact:true}).click();
  const dialog=page.locator('.dialog.ticket');
  await dialog.getByLabel('Tăng tiền G1.OU.O').click();
  await dialog.locator('button[type=submit],.dialog-footer button:last-child').last().click();
  await expect(dialog).toBeHidden();
  expect(writes.at(-1)).toMatchObject({kind:'esport',match:'E1',user_id:7,late:false,details:[{code:'G1.OU.O',money:'50000'}]});
 }
 expect(writes).toHaveLength(2);
});

test('Xóa nhiều vé chỉ gửi các vé được phép sau xác nhận',async({page})=>{
 const writes:unknown[]=[];
 const tickets=['A','B','C','D'].map((ticket,i)=>({ticket,match:'M1',code:i===3?'00':'11',user_id:i===2?8:7,own_delete:true,ticket_name:ticket}));
 await page.setViewportSize({width:320,height:720});
 await page.route('**/api/**',r=>{
  if(r.request().url().endsWith('/auth'))return r.fulfill({json:{id:7,name:'Demo',admin:false}});
  const body=r.request().postDataJSON();
  if(body.action==='ticket-delete-many')writes.push(body.tickets);
  return r.fulfill({json:{data:body.action==='tickets'?tickets:body.action==='catalog'?{teams:[],users:[],seasons:[],allUsers:[]}:[]}});
 });
 await page.goto((process.env.BMT_TEST_URL||'http://127.0.0.1:3072')+'/tickets.aspx');
 await page.getByText('Chọn vé để xóa').click();
 await expect(page.locator('.ledger-actions input')).toHaveCount(2);
 await page.getByText('Chọn tất cả',{exact:true}).click();
 const remove=page.getByText('Xóa (2)',{exact:true});
 page.once('dialog',d=>d.dismiss());
 await remove.click();
 expect(writes).toHaveLength(0);
 page.once('dialog',d=>d.accept());
 await remove.click();
 await expect.poll(()=>writes).toEqual([['A','B'].map(ticket=>({match:'M1',code:'11',user_id:7,ticket}))]);
});
