// Local read-only smoke tests. Uses signed test sessions; never logs credentials.
import assert from 'node:assert/strict';
import sql from 'mssql';
import {signSession} from '../lib/session-token.ts';
import {chromium} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
const origin='http://127.0.0.1:3000';
assert.equal(new URL(process.env.APP_ORIGIN).origin,origin,'Run only against the local test server.');
const pool=await sql.connect({server:process.env.AZURE_SQL_SERVER,port:Number(process.env.AZURE_SQL_PORT||1433),database:process.env.AZURE_SQL_DATABASE,user:process.env.AZURE_SQL_USER,password:process.env.AZURE_SQL_PASSWORD,options:{encrypt:true,trustServerCertificate:process.env.SQL_LOCAL_TRUST_CERTIFICATE==='true',useUTC:true},requestTimeout:30000});
const post=async (action,token,values={},requestOrigin=origin)=>fetch(origin+'/api/data',{method:'POST',headers:{Origin:requestOrigin,'Content-Type':'application/json',...(token?{Cookie:`bmt_session=${token}`}:{})},body:JSON.stringify({action,...values})});
let browser;
try{
  const users=(await pool.request().query('SELECT id,admin FROM dbo.userinfo2 ORDER BY admin DESC,id')).recordset;
  const admin=users.find(u=>Number(u.admin)===1),member=users.find(u=>Number(u.admin)!==1);
  assert.ok(admin);assert.ok(member);
  await pool.close();
  const adminToken=await signSession(admin.id,process.env.SESSION_SECRET),memberToken=await signSession(member.id,process.env.SESSION_SECRET);
  assert.equal((await fetch(origin+'/api/auth')).status,401);
  assert.equal((await post('catalog',null)).status,401);
  assert.equal((await post('catalog',adminToken,{},'https://attacker.invalid')).status,403);
  assert.equal((await post('catalog-save',memberToken,{kind:'team',code:'TEST',name:'Test',admin:true})).status,403);
  assert.equal((await post('tickets',memberToken,{user_id:admin.id})).status,403);
  assert.equal((await post('nonexistent',adminToken)).status,404);
  for(const action of ['catalog','home','matches','esports','champions','standings','copy','tickets']){
    const response=await post(action,adminToken);const body=await response.json();
    assert.equal(response.status,200,`${action}: ${body.error||''}`);
    assert.doesNotMatch(JSON.stringify(body),/"(?:password|keys|r_access|pwd_pass1)"\s*:/i);
    console.log(`${action}: HTTP OK`);
  }
  browser=await chromium.launch({channel:'msedge',headless:true});
  await mkdir('test-results',{recursive:true});
  const context=await browser.newContext({viewport:{width:1440,height:1000}});
  const page=await context.newPage();
  page.setDefaultTimeout(15000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto(origin);await page.getByRole('heading',{name:'Đăng nhập',exact:true}).waitFor();
  await page.screenshot({path:'test-results/login-desktop.png',fullPage:true});
  await context.addCookies([{name:'bmt_session',value:adminToken,domain:'127.0.0.1',path:'/',httpOnly:true,sameSite:'Lax'}]);
  await page.reload();await page.getByRole('heading',{name:'Tổng quan',exact:true}).waitFor();
  await page.getByRole('button',{name:'Bóng đá',exact:true}).click();
  await page.getByRole('heading',{name:'Bóng đá',exact:true}).waitFor();
  await page.getByRole('button',{name:'Sửa',exact:true}).first().waitFor({timeout:60000});
  await page.screenshot({path:'test-results/matches-desktop.png',fullPage:true});
  await page.getByRole('button',{name:'Thêm mới'}).click();await page.getByRole('dialog').waitFor();
  await page.getByRole('dialog').locator('select[name="season"]').waitFor();
  await page.getByRole('button',{name:'Đóng',exact:true}).click();
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:'test-results/matches-mobile.png',fullPage:true});
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth);
  assert.equal(overflow,false,'Mobile viewport must not overflow horizontally.');
  assert.deepEqual(errors,[]);
  console.log('Desktop/mobile UI and authorization checks: OK. No business data modified.');
}finally{await browser?.close();await pool.close();}
