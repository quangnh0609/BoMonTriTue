// Deterministic browser checks: all API calls are intercepted; no database access.
import assert from 'node:assert/strict';
import {chromium,expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
const origin=process.env.UI_TEST_ORIGIN||'http://127.0.0.1:3001';
const browser=await chromium.launch({channel:'msedge',headless:true});
const errors=[],writes=[];
const catalog={teams:[{team:'HOME',team_name:'Đội nhà Alpha',is_active:true},{team:'WAY',team_name:'Đội khách Beta',is_active:true}],seasons:[{season:'S1',season_name:'Giải Ngoại hạng',is_active:true}],users:[{id:7,name:'TEST',fullName:'Test'}],allUsers:[{id:7,name:'TEST',fullName:'Test'}]};
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000}});
 await context.route('**/api/**',async route=>{const request=route.request();if(request.url().endsWith('/auth'))return route.fulfill({json:{id:7,name:'TEST',fullName:'Test',admin:true}});const body=request.postDataJSON();let data=[];if(body.action==='catalog')data=catalog;if(body.action==='matches')data=[{match:'1',season:'S1',home:'Alpha',way:'Beta',time:'2099-01-01T12:00:00Z',status:2,user_host:7}];if(body.action.endsWith('-save')){writes.push(body);data=[{msg:'Đã lưu thành công.'}];}return route.fulfill({json:{data}});});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(origin);await page.getByRole('heading',{name:'Trận đấu sắp tới',exact:true}).waitFor();
 await page.locator('aside').getByRole('button',{name:'Trận đấu',exact:true}).click();
 await page.locator('main[aria-busy=false]').waitFor();
 await page.getByRole('button',{name:'Bộ lọc',exact:true}).click();
 const filterTeam=page.getByRole('combobox',{name:'Đội',exact:true});await filterTeam.fill('beta');
 await page.getByRole('option',{name:'Đội khách Beta WAY',exact:true}).click();await expect(filterTeam).toHaveValue('Đội khách Beta');
 const filterSeason=page.getByRole('combobox',{name:'Giải đấu',exact:true});await filterSeason.fill('ngoai');await page.getByRole('option',{name:'Giải Ngoại hạng S1',exact:true}).click();await expect(filterSeason).toHaveValue('Giải Ngoại hạng');
 await page.getByRole('button',{name:'Thêm trận',exact:true}).click();
 const dialog=page.getByRole('dialog');
 const toggle=dialog.getByRole('button',{name:'Rate',exact:true});
 const rates=dialog.locator('.odds-editor .rate-row input');
 await expect(rates).toHaveCount(24);
 await expect(rates.first()).toBeHidden();
 await toggle.click();
 assert.ok(await rates.evaluateAll(inputs=>inputs.every(el=>el.value==='0.9'&&el.getBoundingClientRect().height>0)));
 const names=await dialog.locator('.odds-editor tbody tr').evaluateAll(rows=>rows.map(row=>row.querySelector('input').name));
 assert.deepEqual(names,['goal_over_under','goal_over_win','goal_under_win','goal_handicap','goal_home_win','goal_way_win','euro_home','euro_draw','euro_way','conner_over_under','conner_over_win','conner_under_win','conner_handicap','conner_home_win','conner_way_win','card_over_under','card_over_win','card_under_win','card_handicap','card_home_win','card_way_win'].map(key=>'h1_'+key));
 await dialog.locator('[name=ft_goal_over_win]').fill('0.88');
 await toggle.click();
 for(const [title,query,option]of [['Giải đấu','S1','Giải Ngoại hạng S1'],['Home','alpha','Đội nhà Alpha HOME'],['Way','WAY','Đội khách Beta WAY']]){await dialog.getByRole('combobox',{name:title,exact:true}).fill(query);await page.getByRole('option',{name:option,exact:true}).click();}
 const line=dialog.locator('input[name=ft_goal_over_under]');await line.focus();let list=page.locator('.line-options');
 await expect(list.getByRole('option')).toHaveCount(801);await expect(list.getByRole('option').first()).toHaveText('-100');await expect(list.getByRole('option').last()).toHaveText('100');assert.equal(await line.isEditable(),false);
 const visible=await list.evaluate(el=>Array.from(el.children).filter(c=>{const b=c.getBoundingClientRect(),r=el.getBoundingClientRect();return b.top>=r.top&&b.bottom<=r.bottom;}).map(c=>c.textContent));assert.deepEqual(visible,['-0.75','-0.5','-0.25','0','0.25','0.5','0.75']);
 await line.press('ArrowDown');await line.press('Enter');await expect(line).toHaveValue('0.25');
 await line.click();await line.press('Home');await line.press('ArrowUp');await line.press('Enter');await expect(line).toHaveValue('-100');
 await line.click();await line.press('End');await line.press('ArrowDown');await line.press('Enter');await expect(line).toHaveValue('100');
 await line.click();await page.getByRole('button',{name:'Bỏ kèo (để trống)',exact:true}).click();await expect(line).toHaveValue('');
 await line.click();await line.press('Escape');await expect(list).toHaveCount(0);
 const rate=dialog.locator('input[name=ft_euro_home]');await rate.fill('abc');await expect(rate).toHaveValue('');await rate.fill('1e3');await expect(rate).toHaveValue('');await rate.fill('1,85');await expect(rate).toHaveValue('1,85');await rate.click();assert.deepEqual(await rate.evaluate(el=>[el.selectionStart,el.selectionEnd]),[0,4]);
 await dialog.locator('input[name=time]').fill('2099-01-01T12:00');await line.click();await line.press('ArrowDown');await line.press('Enter');
 await dialog.getByRole('button',{name:'✓ Lưu lại',exact:true}).click();await expect(dialog).toHaveCount(0);assert.equal(writes[0].ft_euro_home,'1.85');assert.equal(writes[0].ft_goal_over_under,'0.25');assert.equal(writes[0].home,'HOME');assert.equal(writes[0].way,'WAY');assert.equal(writes[0].season,'S1');
 assert.equal(writes[0].ft_goal_over_win,'0.88');
 assert.equal(writes[0].ft_goal_under_win,'0.9');
 // Mobile font/viewport guard covers all input controls, including popup search.
 await page.setViewportSize({width:390,height:844});await page.getByRole('button',{name:'Thêm trận',exact:true}).click();await dialog.getByRole('combobox',{name:'Home',exact:true}).fill('Beta');await expect(page.getByRole('option',{name:'Đội khách Beta WAY',exact:true})).toBeVisible();await page.getByRole('option',{name:'Đội khách Beta WAY',exact:true}).click();
 const sizes=await dialog.locator('input:not([type=hidden])').evaluateAll(inputs=>inputs.filter(el=>el.getBoundingClientRect().height>0).map(el=>parseFloat(getComputedStyle(el).fontSize)));assert.ok(sizes.every(size=>size>=16));const viewport=await page.locator('meta[name=viewport]').getAttribute('content');assert.match(viewport,/maximum-scale=1/);assert.match(viewport,/user-scalable=no/);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await dialog.locator('input[name=ft_goal_over_under]').click();const popup=await page.locator('.line-popup').boundingBox();assert.ok(popup.x>=0&&popup.x+popup.width<=390&&popup.y>=0&&popup.y+popup.height<=844);
 await mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/input-controls-mobile.png'});
 await dialog.locator('input[name=ft_goal_over_under]').press('Escape');await dialog.getByRole('button',{name:'Hủy bỏ',exact:true}).click();
 await page.getByRole('button',{name:'Mở menu',exact:true}).click();await page.locator('aside').getByRole('button',{name:'Esport',exact:true}).click();await page.getByRole('button',{name:'Thêm trận Esport',exact:true}).click();
 await dialog.getByRole('tab',{name:'Game 1',exact:true}).click();
 for(const name of ['ou_line','hc_line','minute_line'])await expect(dialog.locator(`input[name="game:0:${name}"]`)).toHaveAttribute('readonly','');
 const dragon=dialog.locator('input[name="game:0:dragon_ou_line"]');await dragon.fill('text');await expect(dragon).toHaveValue('');await dragon.fill('2.5');await expect(dragon).toHaveValue('2.5');
 assert.deepEqual(errors,[]);console.log('PASS: searchable team/season/Home/Way, 801 centered quarter-step choices, bounds/clear/keyboard, numeric typing/paste/select-all, normalized form data, esports lines and mobile viewport/fonts. All writes intercepted.');
}finally{await browser.close();}
