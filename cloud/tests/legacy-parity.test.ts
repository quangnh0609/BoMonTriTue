import {test} from 'node:test';
import assert from 'node:assert/strict';
import {completeEsportResults} from '../lib/esport-end-game.ts';
import {firstHalfLine,footballBooks,selectMarkets,marketFields} from '../lib/web-market-adapter.ts';
test('web import never maps second-half markets to full-time fields',()=>{
 const markets=['02','12','22','32','42','52','62'].map(code=>({code,name:'H2',bookmaker:'Book',line:1,home:.9,away:.9,draw:3}));
 assert.deepEqual(marketFields(markets),{});
});
import {editPreviewMarkets} from '../lib/web-preview-edits.ts';

test('IIS preview matrix adds missing markets, clears lines and validates all three 1X2 prices',()=>{
 const original=[{code:'23',name:'FT goals',line:2.75,home:.9,away:.9,bookmaker:'Book'}];
 const prefix='api-football:42';
 const changed=editPreviewMarkets(original,{'api-football:42:23':{line:''},'api-football:42:01':{line:'4,25'}},prefix);
 assert.equal(changed.some(m=>m.code==='23'),false);
 assert.equal(changed.find(m=>m.code==='01')?.line,4.25);
 assert.equal(changed.find(m=>m.code==='01')?.home,.9);
 assert.equal(changed.find(m=>m.code==='71')?.line,0);
 assert.equal(changed.find(m=>m.code==='71')?.home,1);
 const handicap=editPreviewMarkets(original,{'api-football:42:31':{line:'-0.5'}},prefix);
 assert.equal(marketFields(handicap).h1_goal_handicap,'-0.5');
 assert.throws(()=>editPreviewMarkets(original,{'api-football:42:71':{line:''}},prefix),/Thiếu kèo giao bóng/);
 assert.throws(()=>editPreviewMarkets(original,{'api-football:42:41':{home:'2'}},prefix),/số hợp lệ/);
 assert.throws(()=>editPreviewMarkets(original,{'api-football:42:23':{line:'-1'}},prefix),/không được âm/);
 assert.throws(()=>editPreviewMarkets(original,{'api-football:42:23':{home:'0'}},prefix),/lớn hơn 0/);
 assert.equal(editPreviewMarkets(original,{'api-football:42:22':{line:1}},prefix).some(m=>m.code==='22'),false);
});
test('end-game settles only ticketed fields and preserves entered results',()=>{
 const games=[{game_no:1,ou_line:'20.5',hc_line:'-1.5',dragon_ou_line:'3.5',minute_line:'30.5'},{game_no:2,result_win:'home',result_kill_home:'30',result_kill_way:'10'},{game_no:6,ou_line:'3.5'}];
 const result=completeEsportResults(games,[{game_no:1},{game_no:2},{game_no:6}],['G1.OU.O','G1.HC.H','G1.MIN.O','G1.FIRST.H','G2.OU.O','G6.OU.O']);
 assert.deepEqual(result[0],{game_no:1,result_kill_home:'11',result_kill_way:'9.5',result_minute:'30.5',result_first:'draw',result_win:'draw'});assert.equal(result[1].result_kill_home,undefined);assert.equal('result_dragon_home' in result[0],false);assert.equal(result[2].result_kill_home,'1');assert.equal(result[2].result_kill_way,'0');
 const explicit=completeEsportResults(games,[{game_no:1,result_win:'way',result_kill_home:'3',result_kill_way:'12'}],['G1.OU.O']);assert.equal(explicit[0].result_kill_home,'3');assert.equal(explicit[0].result_win,'way');
 assert.throws(()=>completeEsportResults([{game_no:1,ou_line:1,hc_line:3}],[],['G1.OU.O','G1.HC.H']),/line không hợp lệ/);
});
test('provider adapter uses the same allowlist, paired prices and first-half rules as IIS',()=>{
 assert.equal(firstHalfLine(2.75),1.25);assert.equal(firstHalfLine(-1.5),-.5);assert.equal(firstHalfLine(.25),0);
 const markets=selectMarkets([{key:'book',title:'Book',markets:[{key:'totals',outcomes:[{name:'Over',point:2.75,price:1.9},{name:'Under',point:2.75,price:1.9}]},{key:'spreads',outcomes:[{name:'Home',point:-.75,price:1.8},{name:'Away',point:.75,price:2.05}]},{key:'team_totals',outcomes:[{name:'Over',point:1,price:1.9}]},{key:'totals_h2',outcomes:[{name:'Over',point:1.25,price:1.9},{name:'Under',point:1.25,price:1.9}]},{key:'h2h',outcomes:[{name:'Home',price:2.28},{name:'Away',price:3.14},{name:'Draw',price:3.8}]}]}],'Home','Away');
 assert.ok(!markets.some(m=>m.code.endsWith('2')));assert.equal(markets.find(m=>m.code==='21')?.line,1.25);assert.equal(markets.find(m=>m.code==='43')?.home,2.3);assert.equal(marketFields(markets).ft_goal_handicap,'-0.75');assert.equal(marketFields(markets).ft_goal_over_win,'0.9');
 const converted=footballBooks([{id:1,name:'Book',bets:[{name:'Asian Handicap',values:[{value:'Home -0.5',odd:'1.9'},{value:'Away -0.5',odd:'1.9'}]},{name:'Cards Asian Handicap',values:[{value:'Home 0.25',odd:'1.9'},{value:'Away 0.25',odd:'1.9'}]}]}],'Home','Away');assert.equal(selectMarkets(converted,'Home','Away').find(m=>m.code==='33')?.line,-.5);assert.equal(selectMarkets(converted,'Home','Away').find(m=>m.code==='63')?.line,.25);
 assert.deepEqual(selectMarkets([{key:'b',markets:[{key:'totals',outcomes:[{name:'Over',point:2.5,price:1.5},{name:'Under',point:2.5,price:2.5}]}]}],'Home','Away'),[]);
});
