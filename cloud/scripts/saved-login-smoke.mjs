// Uses fake credentials and intercepted APIs; never contacts a database.
import {chromium,expect} from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 const context=await browser.newContext();
 await context.route('**/api/**',route=>route.fulfill({status:401,json:{error:'Fixture login rejected'}}));
 const page=await context.newPage();
 await page.goto((process.env.UI_TEST_ORIGIN||'http://127.0.0.1:3001')+'/login.aspx');
 const username=()=>page.locator('input[name=username]'),password=()=>page.locator('input[name=password]');
 const saved=()=>page.getByRole('checkbox',{name:'Lưu mật khẩu',exact:true});
 await expect(saved()).toBeChecked();
 await username().fill('FIXTURE');await password().fill('FakePassword!42');await saved().check();
 await page.reload();await expect(username()).toHaveValue('FIXTURE');await expect(password()).toHaveValue('FakePassword!42');await expect(saved()).toBeChecked();
 await password().fill('UpdatedFakePassword!42');
 await page.reload();await expect(password()).toHaveValue('UpdatedFakePassword!42');
 await page.getByRole('checkbox',{name:'Ghi nhớ đăng nhập',exact:true}).uncheck();
 await page.getByRole('button',{name:'ĐĂNG NHẬP',exact:true}).click();
 await expect(page.locator('.login-card .error')).toHaveText('Fixture login rejected');
 await page.reload();await expect(username()).toHaveValue('FIXTURE');await expect(password()).toHaveValue('UpdatedFakePassword!42');await expect(saved()).toBeChecked();
 await saved().uncheck();
 assert.deepEqual(await page.evaluate(()=>[localStorage.getItem('login_saved_user'),localStorage.getItem('login_saved_pass')]),[null,null]);
 await page.reload();await expect(username()).toHaveValue('');await expect(password()).toHaveValue('');await expect(saved()).not.toBeChecked();
 console.log('PASS: checking saves immediately; edits persist; reload restores credentials; unchecking clears without submit; independent of session checkbox. Fake credentials only.');
}finally{await browser.close();}
