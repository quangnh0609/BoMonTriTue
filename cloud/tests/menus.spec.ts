import {test,expect} from '@playwright/test';

test.use({launchOptions:{executablePath:process.env.CHROMIUM_PATH}});
for(const width of [320,390,1280])test('Menus '+width,async({page},info)=>{
 const user={id:7,name:'DEMO',fullName:'Minh Anh',admin:true};
 const users=[user,{id:8,name:'PLAYER',fullName:'Nguyễn Văn Thành'}];
 const time='2099-01-01T12:00:00';
 const teams=['Arsenal','Chelsea','Manchester United'].map((team_name,i)=>({team:'T'+i,team_name,is_active:i!==2,is_used:i!==1}));
 const seasons=[{season:'EPL',season_name:'Premier League',is_active:true,is_used:false}];
 const data:Record<string,unknown>={
  catalog:{teams,seasons,allUsers:users,users},
  champions:teams.map((t,id)=>({...t,id,season:'EPL',name:'Premier League',time,time_lock:time,status:1,user_host:7,host_name:'Minh Anh',rate_win:3+id})),
  copy:Array.from({length:20},(_,i)=>({match:String(Math.floor(i/2)),match_name:'Arsenal vs Chelsea',code:i%2?'31.H':'23.O',code_name:i%2?'H1. Arsenal +0.5 bàn':'FT. Tài 2.75',money:50000})),
  payments:users.map((u,i)=>({id:u.id,user_id:u.id,host_id:7,host_name:'Minh Anh',user_name:u.fullName,datetime:time,money:150000,clear:i})),
  settings:{accounts:users,cutoffs:[{id:1,cutoff_at:time}]},
  notes:[{id:12,author_id:7,author_name:'Minh Anh',status:'Đang xử lý',created_at:time,revision:2,content:'Kiểm tra giao diện trên điện thoại. '.repeat(12),progress:[{stage:'start',label:'Tiếp nhận',at:time,revision:1},{stage:'work',label:'Đang xử lý',at:time,revision:2}]}]
 };
 const errors:string[]=[];
 page.on('pageerror',err=>errors.push(err.message));
 await page.setViewportSize({width,height:780});
 await page.route('**/api/**',r=>r.fulfill({json:r.request().url().endsWith('/auth')?user:{data:data[r.request().postDataJSON().action]??[]}}));
 await page.goto((process.env.BMT_TEST_URL||'http://127.0.0.1:3080')+'/champions.aspx');
 const mobile=width<1024;
 const menu=page.locator('aside');
 const open=async()=>{if(mobile)await page.locator('.mobile-dock').getByText('Thêm').click();};
 const go=async(name:string)=>{
  await open();
  await menu.getByRole('button',{name,exact:true}).click();
  await expect(page.locator('main')).toHaveAttribute('aria-label',name);
 };
 const check=async(name:string)=>{
  await expect(page.locator('main h1')).toHaveCount(0);
  await page.screenshot({path:info.outputPath(name+'.png')});
  const overflow=await page.locator('main,.table-scroll:visible,.resource-tools,.fixture-tools,.copy-selectors,.popup-fields:visible,.settings-panel').evaluateAll(nodes=>nodes.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.className));
  expect(overflow,name).toEqual([]);
 };
 const close=async()=>{
  const dialog=page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.dialog-footer')).toBeInViewport();
  await check('popup-'+await page.locator('main').getAttribute('aria-label'));
  await dialog.locator('.cancel').click();
  await expect(dialog).toBeHidden();
 };
 await expect(page.locator('.match-card tbody tr')).toHaveCount(3);
 if(width===390){await open();await page.locator('.theme-toggle').click();await page.keyboard.press('Escape');await expect(page.locator('html')).toHaveAttribute('data-theme','light');}
 await check('cup');
 await page.locator('.cup-toggle').click();
 await expect(page.locator('.match-card table')).toHaveCount(0);
 await page.locator('.toggle-groups').click();
 await expect(page.locator('.match-card table')).toBeVisible();
 await page.locator('.fixture-add').click();
 await close();
 await go('Chép bài');
 await page.getByLabel('Chọn học sinh giỏi').selectOption('8');
 await page.getByLabel('Chọn vé 2',{exact:true}).check();
 await page.getByLabel('Tăng tiền vé 2',{exact:true}).click();
 await expect(page.locator('.copy-summary')).toContainText('1 vé · 100 000');
 await check('copy');
 await page.locator('.copy-match-head input').first().check();
 await expect(page.locator('.copy-summary')).toContainText('2 vé · 150 000');
 expect(await page.locator('.copy-match,.wager-cell,.money-stepper').evaluateAll(els=>els.every(el=>el.scrollWidth<=el.clientWidth+1))).toBe(true);
 await page.locator('.copy-list .wager-cell').last().scrollIntoViewIfNeeded();
 await expect(page.locator('.copy-summary')).toBeInViewport({ratio:1});
 await go('Phép thuật');
 await expect(page.locator('.payment-row')).toHaveCount(2);
 await check('payment');
 await page.getByLabel('Sửa phép thuật').first().click();
 await close();
 for(const name of ['Đội','Mùa giải']){
  await go(name);
  await expect(page.locator('.catalog-table .danger')).toHaveCount(1);
  await check(name);
  await page.getByLabel('Sửa',{exact:true}).first().click();
  await close();
 }
 await go('Yêu cầu');
 await page.locator('.note-progress summary').click();
 await check('notes');
 await page.locator('.note-expand').click();
 await expect(page.locator('.note-expand')).toHaveText('Thu gọn');
 await go('Cài đặt');
 await expect(page.locator('.password-key')).toHaveCount(2);
 await check('settings');
 await page.locator('.password-key').first().click();
 await close();
 await page.getByText('Cấu hình mốc',{exact:true}).click();
 await check('cutoffs');
 await open();
 await page.locator('.theme-toggle').click();
 if(mobile)await page.keyboard.press('Escape');
 await expect(page.locator('html')).toHaveAttribute('data-theme',width===390?'dark':'light');
 await check('alternate-theme');
 expect(errors).toEqual([]);
});
