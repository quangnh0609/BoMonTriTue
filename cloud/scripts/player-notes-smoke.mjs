// Run against next start. Fulfill every API request locally, including all mutations.
import assert from 'node:assert/strict';
import {chromium,expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';

const origin=process.env.UI_TEST_ORIGIN||'http://127.0.0.1:3001';
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'msedge'}),headless:true});
try{
 const page=await browser.newPage({viewport:{width:1366,height:900}});
 page.setDefaultTimeout(6000);
 const errors=[],requests=[],confirmations=[];
 const player={id:7,name:'PLAYER',fullName:'Thành viên',admin:false};
 const admin={id:8,name:'OWNER',fullName:'Quản trị',admin:true};
 let user=player,note=null,cleared=false;
 const event={season:'S1',time:'2099-02-01T12:00:00Z',user_host:8,home:'A',way:'B',status:2};
 const total={user_id:7,rowBold:'1',ticket_name:'Thành viên',match:'',money:100,money_win:90,rowColor:'#ff3333',can_settle_player:true};
 page.on('pageerror',e=>errors.push(e.message));
 page.on('dialog',async dialog=>{confirmations.push(dialog.message());await dialog.accept();});
 await page.route('**/api/**',async route=>{
  if(route.request().url().endsWith('/auth'))return route.fulfill({json:user});
  const b=route.request().postDataJSON();
  requests.push(b);
  let data=[];
  switch(b.action){
   case 'catalog':data={teams:[],seasons:[],users:[user],allUsers:[admin,player]};break;
   case 'matches':data=[{...event,match:'F'},{...event,match:'L',status:1}];break;
   case 'esports':data=[{...event,match_id:'E',created_by:8,match_time:event.time}];break;
   case 'champions':data=[{...event,id:1,name:'Cup',team:'A',time_lock:'2099-01-31T12:00:00Z',status:1}];break;
   case 'ticket-codes':data=[{code:'23.O',code_name:'FT. Tài bàn',money:0}];break;
   case 'match-tickets':data=[total,{user_id:7,rowBold:'0',ticket_name:'Vé',match:b.match||'000001',code:'23',result_name:'Thắng',clear:Number(cleared),ticket_host:8}];break;
   case 'tickets':data=cleared?[]:[total];break;
   case 'ticket-bulk-clear':cleared=true;data=[{msg:'Thành công'}];break;
   case 'notes':data=note?[note]:[];break;
   case 'note-create':data=note={content:b.content,id:9,author_id:user.id,author_name:user.fullName,created_at:'2026-12-20T15:05:00Z',status:'Tạo mới',revision:1};break;
   case 'note-delete':return route.fulfill({status:400,json:{error:'Ghi chú đã thay đổi hoặc bị xóa. Hãy tải lại danh sách.'}});
   case 'note-edit':case 'note-status':data=note={...note,content:b.content??note.content,status:b.status??note.status,revision:note.revision+1};break;
  }
  return route.fulfill({json:{data}});
 });
 const go=async section=>{await page.goto(origin+'/'+section+'.aspx',{waitUntil:'domcontentloaded'});};
 const button=(area,name)=>area.getByRole('button',{name,exact:true});
 const nav=page.locator('aside nav');
 const checkRequestMenu=async()=>{
  const expected=user.admin?['Đội','Mùa giải','Yêu cầu','Cài đặt']:['Cài đặt'];
  await expect(nav.locator('.nav-bottom, .nav-bottom ~ button')).toHaveText(expected);
  const entry=button(nav,'Yêu cầu');
  if(!user.admin){await expect(entry).toHaveCount(0);return;}
  await expect(entry).toBeInViewport({ratio:0.99});
  const requestBox=await entry.boundingBox();
  const settingsBox=await button(nav,'Cài đặt').boundingBox();
  assert.ok(Math.abs(settingsBox.y-requestBox.y-requestBox.height)<1);
 };
 await go('matches');
 await expect(page.locator('.match-card')).toHaveCount(2);
 await expect(page.locator('.status-1 .bet')).toHaveCount(0);
 await button(page.locator('.status-2'),'Cược').click();
 await expect(page.locator('.ticket-entry .form-grid input').first()).toHaveValue('Thành viên');
 assert.equal(requests.find(r=>r.action==='ticket-codes').late,false);
 await expect(page.locator('.ticket-entry [role=combobox]')).toHaveCount(0);
 await go('matches');
 await checkRequestMenu();
 await go('notes');
 await expect(page.locator('.notes-panel .empty')).toBeVisible();
 await expect(button(page,'Thêm yêu cầu')).toHaveCount(0);
 await page.setViewportSize({width:375,height:820});
 await button(page,'Mở menu').click();
 await checkRequestMenu();
 await page.setViewportSize({width:1366,height:900});
 user=admin;
 await go('matches');
 await button(nav,'Yêu cầu').click();
 await expect(page).toHaveURL(origin+'/notes.aspx');
 await expect(page.locator('.breadcrumb')).toContainText('Yêu cầu');
 await expect(page.getByRole('heading',{level:1})).toHaveText('Yêu cầu');
 await expect(page.locator('.notes-panel .empty')).toHaveText('Chưa có yêu cầu phù hợp.');
 await page.getByLabel('Nội dung yêu cầu').fill('Chỉnh lại trường tỷ lệ cho hiệp 1');
 await button(page,'Thêm yêu cầu').click();
 await expect(page.getByRole('status')).toHaveText('Đã lưu yêu cầu #9.');
 await expect(page.locator('.note-byline')).toContainText('Quản trị');
 await expect(page.locator('select.note-status')).toHaveCount(1);
 await button(page,'Sửa').click();
 await page.getByLabel('Sửa nội dung').fill('Kiểm tra tỷ lệ đã lưu');
 await button(page,'Lưu').click();
 await expect(page.locator('.note-content')).toHaveText('Kiểm tra tỷ lệ đã lưu');
 await mkdir('test-results/player-notes',{recursive:true});
 await page.screenshot({path:'test-results/player-notes/request-author.png'});
 await page.setViewportSize({width:375,height:820});
 await button(page,'Mở menu').click();
 await checkRequestMenu();
 await button(nav,'Yêu cầu').click();
 await page.setViewportSize({width:1366,height:900});
 await button(page,'Xóa').click();
 assert.equal(confirmations.shift(),'Xóa yêu cầu #9?');
 await expect(page.locator('.notes-panel').getByRole('alert')).toHaveText('Yêu cầu đã thay đổi hoặc bị xóa. Hãy tải lại danh sách.');
 user=admin;
 await go('notes');
 await checkRequestMenu();
 await expect(nav.locator('.active')).toHaveText('Yêu cầu');
 await page.getByLabel('Trạng thái yêu cầu #9').selectOption('Đang xử lý');
 await expect(page.locator('.note-status')).toHaveAttribute('data-state','Đang xử lý');
 await button(page,'Sao chép prompt').click();
 await expect(page.getByRole('status')).toHaveText('Đã sao chép prompt cho yêu cầu #9.');
 note={...note,revision:6,progress:[
   {revision:4,stage:'received',label:'B1 · Đã tiếp nhận',at:'2026-12-20T15:06:00Z'},
   {revision:5,stage:'analysis',label:'B2 · Đang phân tích',at:'2026-12-20T15:07:00Z'},
   {revision:6,stage:'review',label:'B2 · Chờ chốt phương án',at:'2026-12-20T15:08:00Z'}
 ]};
 await page.getByLabel('Nội dung yêu cầu').fill('Bản nháp');
 await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
 await expect(page.locator('.note-progress summary')).toContainText('Chờ chốt phương án');
 await expect(page.getByLabel('Nội dung yêu cầu')).toHaveValue('Bản nháp');
 await page.locator('.note-progress summary').click();
 await expect(page.locator('.note-progress li')).toHaveCount(3);
 await page.setViewportSize({width:375,height:820});
 await expect.poll(async()=>(await page.locator('aside').boundingBox()).x).toBeLessThan(-220);
 await button(page,'Mở menu').click();
 await checkRequestMenu();
 await page.screenshot({path:'test-results/player-notes/request-menu.png'});
 await button(nav,'Yêu cầu').click();
 await expect.poll(async()=>(await page.locator('aside').boundingBox()).x).toBeLessThan(-220);
 await page.screenshot({path:'test-results/player-notes/notes.png'});
 await button(page,'Chuyển sang giao diện tối').click();
 await page.screenshot({path:'test-results/player-notes/notes-dark.png'});
 await button(page,'Chuyển sang giao diện sáng').click();
 await page.locator('select.note-status').selectOption('Hủy');
 await expect(page.locator('.note-progress summary')).toContainText('Lịch sử xử lý trước khi cập nhật');
 const checkCompleted=async()=>{
  await expect(page.locator('span.note-status')).toHaveText('Hoàn thành');
  await expect(page.locator('select.note-status')).toHaveCount(0);
  await expect(button(page,'Sửa')).toHaveCount(0);
  await expect(button(page,'Xóa')).toHaveCount(0);
  await expect(page.getByLabel('Sửa nội dung')).toHaveCount(0);
  await expect(page.locator('.note-content')).toHaveText('Kiểm tra tỷ lệ đã lưu');
  await expect(page.locator('.note-progress summary')).toBeVisible();
  await expect(button(page,'Sao chép prompt')).toHaveCount(user.admin?1:0);
 };
 await expect(button(page,'Xóa')).toBeEnabled();
 const openNote=note;
 await page.locator('select.note-status').selectOption('Hoàn thành');
 await checkCompleted();
 await button(page,'Sao chép prompt').click();
 await expect(page.getByRole('status')).toHaveText('Đã sao chép prompt cho yêu cầu #9.');
 await page.screenshot({path:'test-results/player-notes/request-completed.png'});
 user=player;
 await go('notes');
 await checkCompleted();
 // Another administrator completes the note while this tab has a draft open.
 user=admin;
 note=openNote;
 await page.setViewportSize({width:1366,height:900});
 await go('notes');
 await button(page,'Sửa').click();
 await page.getByLabel('Sửa nội dung').fill('Bản nháp chưa lưu');
 note={...note,status:'Hoàn thành',revision:note.revision+1};
 await button(page,'Tải lại').click();
 await checkCompleted();
 const all=page.getByRole('button',{name:'Thanh toán tất cả vé của Thành viên'});
 for(const [section,kind,match] of [['matches','football','F'],['esports','esport','E'],['champions','champion',undefined],['tickets','all',undefined]]){
  cleared=false;
  await go(section);
  if(section!=='tickets'){
   const card=section==='matches'?page.locator('.status-2.match-card'):page.locator('.match-card');
   await button(card,'Vé cược').click();
  }
  await expect(all).toBeVisible();
  await page.screenshot({path:'test-results/player-notes/'+section+'.png'});
  await all.click();
  if(section==='tickets'){
   await expect(page.getByRole('dialog')).toContainText('kể cả ngoài bộ lọc');
   await button(page.getByRole('dialog'),'Xác nhận').click();
   await expect(all).toHaveCount(0);
  }else await expect(all).toBeDisabled();
  const body=requests.filter(b=>b.action==='ticket-bulk-clear').at(-1);
  assert.equal(body.user_id,7);
  assert.equal(body.kind,kind);
  assert.equal(body.match,match);
  if(kind==='champion'){assert.equal(body.season,'S1');assert.equal(body.time,event.time);}
 }
 assert.equal(confirmations.length,3);
 assert.deepEqual(errors,[]);
 console.log('PASS: upcoming football only, note creation, editing, completed note lock, admin prompt, four settlement scopes.');
}finally{await browser.close();}
