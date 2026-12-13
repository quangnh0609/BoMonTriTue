// Read-only UI verification against the local cloud app and imported trial data.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {createRequire} from 'node:module';
import pg from 'pg';
import {chromium,expect} from '@playwright/test';
import {signSession} from '../lib/session-token.ts';
const require=createRequire(import.meta.url);
require('@next/env').loadEnvConfig(process.cwd());
const origin=process.env.UI_TEST_ORIGIN||'http://127.0.0.1:3000';
const schema=process.env.BMT_SCHEMA||'bmt_trial';
assert.match(schema,/^bmt(?:_trial|_fixture)?$/);
const url=new URL(process.env.DATABASE_URL);url.searchParams.set('sslmode','verify-full');
const pool=new pg.Pool({connectionString:url.toString(),max:1,connectionTimeoutMillis:20000});
let browser;
try{
 const {rows}=await pool.query(`SELECT id FROM ${schema}.userinfo2 WHERE admin=1 ORDER BY id LIMIT 1`);
 assert.ok(rows[0],'An imported admin is needed for this read-only check.');
 const token=await signSession(rows[0].id,process.env.SESSION_SECRET);
 browser=await chromium.launch({channel:'msedge',headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 const page=await context.newPage();page.setDefaultTimeout(30000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&m.text().includes('key'))console.log(m.text());});
 await mkdir('test-results',{recursive:true});
 await page.goto(origin);
 await page.getByRole('heading',{name:'ĐĂNG NHẬP',exact:true}).waitFor();
 assert.equal(await page.locator('.login-options input[type=checkbox]').count(),2);
 await page.screenshot({path:'test-results/iis-parity-login-desktop.png'});
 await context.addCookies([{name:'bmt_session',value:token,domain:'127.0.0.1',path:'/',httpOnly:true,sameSite:'Lax'}]);
 await page.reload();
 await page.getByRole('heading',{name:'Trận đấu sắp tới',exact:true}).waitFor();
 await page.locator('main.content[aria-busy=false]').waitFor();
 assert.equal(await page.locator('.content>.error').count(),0,await page.locator('.content').innerText());
 await page.screenshot({path:'test-results/iis-parity-home-desktop.png'});
 for(const section of ['Trận đấu','Kèo chung cuộc','Esport','Vé cược','Chép bài','Phép thuật','Đội','Mùa giải','Cài đặt']){
  await page.locator('aside').getByRole('button',{name:section,exact:true}).click();
  await page.locator('.breadcrumb').getByText(section,{exact:true}).waitFor();
  await page.locator('main.content[aria-busy=false]').waitFor();
  assert.equal(await page.locator('.content>.error').count(),0,`${section}: ${await page.locator('.content').innerText()}`);
  if(section==='Trận đấu'){
   await page.getByRole('button',{name:'Bộ lọc',exact:true}).click();
   await page.getByLabel('Từ ngày',{exact:true}).fill('2026-01-01');
   await page.getByRole('button',{name:'Tìm kiếm',exact:true}).click();
   await page.locator('main.content[aria-busy=false]').waitFor();
   await page.getByRole('button',{name:'Bộ lọc',exact:true}).click();
   await page.screenshot({path:'test-results/iis-parity-matches-desktop.png'});
   await page.getByRole('button',{name:'Thêm trận',exact:true}).click();
   await page.getByRole('dialog').waitFor();
   assert.equal(await page.getByRole('dialog').locator('input[name=ft_goal_over_under]').count(),1);
   await page.screenshot({path:'test-results/iis-parity-match-editor.png'});
   await page.getByRole('button',{name:'Hủy bỏ',exact:true}).click();
  }
 }
 await page.setViewportSize({width:390,height:844});
 await page.getByRole('button',{name:'Mở menu',exact:true}).click();
 await page.locator('aside').getByRole('button',{name:'Trận đấu',exact:true}).click();
 await expect.poll(()=>page.locator('aside').evaluate(el=>el.getBoundingClientRect().right<=0.5)).toBe(true);
 await page.locator('main.content[aria-busy=false]').waitFor();
 await page.locator('.match-card').first().waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'No horizontal page overflow on mobile');
 await page.screenshot({path:'test-results/iis-parity-matches-mobile.png'});
 await page.getByRole('button',{name:'Mở menu',exact:true}).click();
 await page.screenshot({path:'test-results/iis-parity-menu-mobile.png'});
 assert.deepEqual(errors,[]);
 console.log('Read-only UI checks passed: login, home, nine sections, filter, match editor, mobile menu and overflow. No business data modified.');
}finally{await browser?.close();await pool.end();}
