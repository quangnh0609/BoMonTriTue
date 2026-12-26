// Exercise the built UI on loopback. Every API request from the page is mocked.
import {chromium,expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
import next from 'next';

const app=next({dev:false,hostname:'127.0.0.1'});
await app.prepare();
const server=createServer(app.getRequestHandler());
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
try{
 const direct=await fetch(origin+'/api/note-cloud',{method:'POST',body:'{}'});
 assert.ok([401,404].includes(direct.status));
 browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'msedge'}),headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const requests=[],errors=[];
 await page.context().grantPermissions(['clipboard-read','clipboard-write'],{origin});
 const fixture={id:7,name:'TEST',fullName:'Thử nghiệm',admin:true};
 const note={id:12,revision:1,content:'Bổ sung bộ lọc theo mùa giải',author_id:9,author_name:'Thành viên',
  created_at:'2026-12-24T01:05:00Z',status:'Tạo mới',cloud:null};
 page.setDefaultTimeout(7000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',async d=>{errors.push(d.message());await d.dismiss();});
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!==origin)return route.abort();
  if(!url.pathname.startsWith('/api/'))return route.continue();
  if(url.pathname==='/api/auth')return route.fulfill({json:fixture});
  const body=req.postDataJSON();
  let data=[];
  if(body.action==='catalog')data={teams:[],seasons:[],users:[fixture],allUsers:[fixture]};
  if(body.action==='notes')data=[note];
  if(body.action==='note-cloud')requests.push(body);
  return route.fulfill({json:{data}});
 });
 const button=name=>page.getByRole('button',{name,exact:true});
 const load=async()=>{await page.goto(origin+'/notes.aspx',{waitUntil:'domcontentloaded'});await expect(page.locator('.note-item')).toBeVisible();};
 const sync=()=>page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 await load();
 const retired=async()=>{
  await expect(page.getByRole('button',{name:/Chạy Codex|Chốt và viết mã|Phân tích lại/})).toHaveCount(0);
  await expect(page.locator('.note-cloud')).toHaveCount(0);
  await expect(page.locator('.notes-panel')).not.toContainText('chưa được bật');
 };
 await retired();
 await button('Sao chép prompt').click();
 await expect(page.getByRole('status')).toContainText('Đã sao chép');
 const prompt=await page.evaluate(()=>navigator.clipboard.readText());
 assert.match(prompt,/git fetch .*cloud\/vercel-neon.*--ff-only.*SKILL\.md.*B4/s);
 assert.ok(prompt.includes('#12')&&prompt.includes('Phiên bản 1')&&prompt.includes('notes.mjs list 12')&&prompt.endsWith(note.content));
 note.revision=4;
 note.status='Đang xử lý';
 note.progress=[{revision:4,stage:'review',label:'B2 · Chờ chốt phương án',at:note.created_at}];
 note.cloud={state:'review',result:'legacy result'};
 await sync();
 await expect(page.locator('.note-progress summary')).toContainText('Chờ chốt phương án');
 await retired();
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await mkdir('test-results/note-cloud',{recursive:true});
 await page.screenshot({path:'test-results/note-cloud/mobile-review.png',fullPage:true});
 note.revision=7;
 note.progress.push({revision:7,stage:'ready',label:'B4 · Chờ triển khai',at:note.created_at});
 await page.setViewportSize({width:1366,height:900});
 await sync();
 await expect(page.locator('.note-progress summary')).toContainText('Chờ triển khai');
 await retired();
 await page.screenshot({path:'test-results/note-cloud/desktop-ready.png'});
 fixture.admin=false;
 await load();
 await retired();
 await expect(button('Sao chép prompt')).toHaveCount(0);
 assert.deepEqual(errors,[]);
 assert.deepEqual(requests,[]);
 console.log('PASS: mobile, desktop, admin-only prompt, progress refresh and no legacy dispatch.');
}finally{
 await browser?.close();
 server.closeAllConnections();
 await new Promise(resolve=>server.close(resolve));
 await app.close();
}
