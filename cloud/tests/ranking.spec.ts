import {test,expect} from '@playwright/test';

test.use({launchOptions:{executablePath:process.env.CHROMIUM_PATH}});

for(const width of [390,1280]){
 test('ranking view at '+width, async ({page})=>{
  let id=1;
  const rows=[{name:'An',money_win:-10,balance:20},{name:'Bình',money_win:0,balance:-40}];
  await page.setViewportSize({width,height:844});
  await page.route('**/api/auth',route=>route.fulfill({json:{id,name:'Demo',fullName:'Demo',admin:false}}));
  await page.route('**/api/data',route=>{
   const {action}=route.request().postDataJSON();
   const data=action==='catalog'?{teams:[],seasons:[],users:[],allUsers:[]}:
    action==='standings'?rows:[];
   return route.fulfill({json:{data}});
  });
  await page.goto((process.env.BMT_TEST_URL||'http://localhost:3000')+'/home.aspx');
  const panel=page.locator('.ranking');
  const toggle=panel.locator('.ranking-heading button');
  const value=panel.locator('.ranking-chart-value');
  await expect(value).toHaveText(['-10','+20','0','-40']);
  const bars=panel.locator('.ranking-bar');
  await expect(bars).toHaveCount(4);
  expect(await bars.evaluateAll(nodes=>nodes.map(node=>[(node as HTMLElement).style.left,(node as HTMLElement).style.width]))).toEqual([
   ['37.5%','12.5%'],['50%','25%'],['50%','0%'],['0%','50%']
  ]);
  const chart=panel.locator('.ranking-chart');
  expect(await chart.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  const [profit,balance]=await panel.locator('.ranking-bar-track').evaluateAll(nodes=>nodes.map(node=>node.getBoundingClientRect()));
  expect(profit.x).toBe(balance.x);
  expect(profit.bottom).toBeLessThanOrEqual(balance.top);
  const profitButton=chart.getByRole('button',{name:'Lãi/lỗ'});
  const balanceButton=chart.getByRole('button',{name:'Số dư'});
  const height=()=>panel.locator('.ranking-chart-person').first().evaluate(el=>el.clientHeight);
  const fullHeight=await height();
  await balanceButton.click();
  await expect(balanceButton).toHaveAttribute('aria-pressed','true');
  await expect(value).toHaveText(['+20','-40']);
  expect(await height()).toBeLessThan(fullHeight);
  await profitButton.click();
  await expect(balanceButton).toHaveAttribute('aria-pressed','false');
  await expect(value).toHaveText(['-10','0']);
  expect(await bars.first().evaluate(el=>(el as HTMLElement).style.width)).toBe('50%');
  await profitButton.press('Enter');
  await expect(value).toHaveText(['-10','+20','0','-40']);
  await balanceButton.click();
  await balanceButton.click();
  await expect(bars).toHaveCount(4);
  await profitButton.click();
  await page.reload();
  await expect(value).toHaveText(['-10','+20','0','-40']);
  await toggle.click();
  await page.reload();
  await expect(panel.locator('table')).toContainText('An');
  id=2;
  await page.reload();
  await expect(value).toHaveText(['-10','+20','0','-40']);
  id=1;
  await page.reload();
  await expect(toggle).toHaveText('Biểu đồ');
  await toggle.click();
  await page.reload();
  await expect(value).toHaveText(['-10','+20','0','-40']);
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked');}}));
  await page.reload();
  await expect(value).toHaveText(['-10','+20','0','-40']);
  await toggle.click();
  await expect(panel.locator('table')).toContainText('An');
  rows.length=0;
  await toggle.click();
  await page.reload();
  await expect(chart).toContainText('Chưa có dữ liệu xếp hạng.');
 });
}
