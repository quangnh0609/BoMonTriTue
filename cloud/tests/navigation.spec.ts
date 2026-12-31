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
      await page.keyboard.press('Escape');
      await expect(aside).toBeHidden();
      await dock.getByText('Esport').click();
      await expect(page).toHaveURL(/esports\.aspx/);
      await dock.getByText('Trang chủ').click();
      await page.locator('.home-tickets').scrollIntoViewIfNeeded();
      await expect(dock).toBeInViewport();
    }
    await page.locator('.theme-toggle').click();
    await page.reload();
    await expect(page.locator('.theme-toggle')).toHaveAttribute('aria-pressed','false');
  });
}
