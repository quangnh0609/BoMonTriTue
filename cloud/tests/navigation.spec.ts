import {test,expect} from '@playwright/test';

test.use({launchOptions:{executablePath:process.env.CHROMIUM_PATH}});
for(const width of [320,390,768,1280]){
  test('Sports dashboard '+width,async({page})=>{
    const admin=width===390;
    await page.setViewportSize({width,height:844});
    await page.route('**/api/auth',r=>r.fulfill({json:{id:1,name:'Demo',fullName:'Minh Anh',admin}}));
    await page.route('**/api/data',r=>{
      const {action}=r.request().postDataJSON();
      const data=action==='catalog'?{teams:[],seasons:[],users:[],allUsers:[]}:
        action==='standings'?['Minh Anh','Hoàng','Tuấn','Duy','Sơn'].map((name,i)=>({name,money_win:9000-i*3000,balance:23000-i*2000})):
        action==='home'?['Chelsea','Roma','Liverpool','Valencia'].map((way,i)=>({match:i+1,home:'Arsenal',way,season_name:'Premier League',time:'2026-08-19T18:30:00',bet_print_type:'match'})):[];
      return r.fulfill({json:{data}});
    });
    await page.goto((process.env.BMT_TEST_URL||'http://127.0.0.1:3042')+'/home.aspx');
    await expect(page.locator('.bet-item')).toHaveCount(4);
    await expect(page.locator('.ranking-chart-person')).toHaveCount(5);
    await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
    await expect(page.locator('.topbar,.breadcrumb,.page-title')).toHaveCount(0);
    expect((await page.locator('.upcoming').boundingBox())!.y).toBeLessThan(20);
    const dock=page.locator('.mobile-dock'),aside=page.locator('aside');
    const ranking=await page.locator('.ranking').boundingBox();
    const fixtures=await page.locator('.upcoming').boundingBox();
    expect(await page.locator('.section-home').evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
    await page.screenshot({path:test.info().outputPath('home.png')});
    if(width>=1024){
      await expect(dock).toBeHidden();
      await expect(aside).toBeVisible();
      expect(ranking!.x).toBeGreaterThan(fixtures!.x);
    }else{
      expect(ranking!.y).toBeGreaterThan(fixtures!.y+fixtures!.height);
      await expect(dock.locator('button')).toHaveCount(5);
      await dock.getByText('Thêm').click();
      await expect(aside).toBeVisible();
      await expect(aside.getByText('Yêu cầu')).toHaveCount(admin?1:0);
      const handle=aside.locator('.sheet-handle');
      await handle.evaluate(el=>{
        for(const [type,clientY] of [['touchstart',50],['touchend',120]] as const){
          const point=new Touch({identifier:1,target:el,clientY});
          el.dispatchEvent(new TouchEvent(type,{bubbles:true,touches:type==='touchstart'?[point]:[],changedTouches:[point]}));
        }
      });
      await expect(aside).toBeHidden();
      await dock.getByText('Thêm').click();
      await page.keyboard.press('Escape');
      await expect(aside).toBeHidden();
      await dock.getByText('Esport').click();
      await expect(page).toHaveURL(/esports\.aspx/);
      await expect(page.locator('.page-title')).toHaveCount(0);
      await expect(page.locator('main')).toHaveAttribute('aria-label','Esport');
      await dock.getByText('Trang chủ').click();
      await page.locator('.home-tickets').scrollIntoViewIfNeeded();
      await expect(dock).toBeInViewport();
      await dock.getByText('Thêm').click();
    }
    await expect(aside.locator('.account strong')).toHaveText('Minh Anh');
    await expect(aside.locator('.logout')).toBeInViewport();
    await page.locator('.theme-toggle').click();
    await page.reload();
    await expect(page.locator('.theme-toggle')).toHaveAttribute('aria-pressed','false');
    if(width<1024)await dock.getByText('Thêm').click();
    const logout=page.waitForRequest(r=>r.url().endsWith('/api/auth')&&r.method()==='POST');
    await aside.locator('.logout').click();
    expect((await logout).postDataJSON().action).toBe('logout');
    await expect(page.locator('.login-card')).toBeVisible();
  });
}

test('Home Screen keeps the launch URL across menu changes and Back',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));
  await page.route('**/api/auth',r=>r.fulfill({json:{id:1,name:'Demo',admin:true}}));
  await page.route('**/api/data',r=>r.fulfill({json:{data:r.request().postDataJSON().action==='catalog'?{teams:[],seasons:[],users:[],allUsers:[]}:[]}}));
  const url=(process.env.BMT_TEST_URL||'http://127.0.0.1:3042')+'/home.aspx';
  await page.goto(url);
  const buttons=page.locator('.mobile-dock button');
  await buttons.nth(1).click();
  await expect(buttons.nth(1)).toHaveAttribute('aria-current','page');
  await expect(page).toHaveURL(url);
  await buttons.nth(2).click();
  await expect(buttons.nth(2)).toHaveAttribute('aria-current','page');
  await expect(page).toHaveURL(url);
  await page.goBack();
  await expect(buttons.nth(1)).toHaveAttribute('aria-current','page');
});
