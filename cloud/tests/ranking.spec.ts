import {test,expect} from '@playwright/test';

test.use({launchOptions:{executablePath:process.env.CHROMIUM_PATH}});

for(const width of [390,1280]){
 test('ranking view at '+width, async ({page})=>{
  let id=1;
  await page.setViewportSize({width,height:844});
  await page.route('**/api/auth',route=>route.fulfill({json:{id,name:'Demo',fullName:'Demo',admin:false}}));
  await page.route('**/api/data',route=>{
   const {action}=route.request().postDataJSON();
   const data=action==='catalog'?{teams:[],seasons:[],users:[],allUsers:[]}:
    action==='standings'?[{name:'An',money_win:-10,balance:20}]:[];
   return route.fulfill({json:{data}});
  });
  await page.goto((process.env.BMT_TEST_URL||'http://localhost:3000')+'/home.aspx');
  const panel=page.locator('.ranking');
  const toggle=panel.locator('.ranking-heading button');
  const value=panel.locator('.ranking-chart-value');
  await expect(value).toHaveText('-10');
  await panel.getByRole('button',{name:'Số dư'}).click();
  await expect(value).toHaveText('+20');
  await toggle.click();
  await page.reload();
  await expect(panel.locator('table')).toContainText('An');
  id=2;
  await page.reload();
  await expect(value).toHaveText('-10');
  id=1;
  await page.reload();
  await expect(toggle).toHaveText('Biểu đồ');
  await toggle.click();
  await page.reload();
  await expect(value).toHaveText('-10');
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}}));
  await page.reload();
  await expect(value).toHaveText('-10');
  await toggle.click();
  await expect(panel.locator('table')).toContainText('An');
 });
}
