// All API calls are mocked; these checks never write to the database.
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const page=await browser.newPage();
 const match={match:'1',season:'S1',home:'HOME',way:'WAY',time:'2099-01-01T12:00:00Z',status:2,user_host:7};
 await page.route('**/api/**',route=>{
  if(route.request().url().endsWith('/auth'))return route.fulfill({json:{id:7,name:'TEST',admin:true}});
  const {action}=route.request().postDataJSON();
  const data=action==='catalog'?{teams:[{team:'HOME',team_name:'Alpha',is_active:true},{team:'WAY',team_name:'Beta',is_active:true}],seasons:[{season:'S1',season_name:'League',is_active:true}],users:[],allUsers:[]}:action==='matches'||action==='match-detail'?[match]:action==='match-result-fields'?[{field:'h1_goal'},{field:'ft_goal'},{field:'serve'}]:[];
  return route.fulfill({json:{data}});
 });
 await page.addInitScript(()=>localStorage.setItem('theme:user:7','dark'));
 await mkdir('test-results/dark-match',{recursive:true});
 for(const width of [375,1440]){
  await page.setViewportSize({width,height:1000});
  await page.goto(new URL('/matches.aspx',process.env.UI_TEST_ORIGIN||'http://localhost:3001').href);
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  for(const action of ['Thêm trận','Sửa','Sao chép','Kết quả']){
   await page.getByRole('button',{name:action,exact:true}).click();
   const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();
   const cells=dialog.locator(action==='Kết quả'?'.result-grid td:first-child':'.odds-editor .euro-row td:first-child');
   await expect(cells.first()).toHaveCSS('background-color','rgb(56, 41, 30)');
   assert.equal(await dialog.evaluate(el=>el.scrollWidth>el.clientWidth),false);
   if(action!=='Kết quả'){
    await dialog.locator('input[name=ft_goal_over_under]').click();
    await expect(page.locator('.line-options [aria-selected=true]')).toHaveCSS('background-color','rgb(30, 58, 95)');
    await page.keyboard.press('Escape');
    await dialog.getByRole('combobox',{name:'Home',exact:true}).fill('Alpha');
    await expect(page.locator('.search-options [data-highlighted=true]')).toHaveCSS('background-color','rgb(30, 58, 95)');
    await page.keyboard.press('Escape');
   }
   await page.screenshot({path:`test-results/dark-match/${width}-${action}.png`});
   await dialog.getByRole('button',{name:'Hủy bỏ',exact:true}).click();
  }
 }
 console.log('PASS: dark result, new, edit and copy dialogs, highlighted pickers, mobile/desktop layout.');
}finally{await browser.close();}
