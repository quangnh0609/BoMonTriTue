import {test} from 'node:test';
import assert from 'node:assert/strict';
import {orderTicketReport} from '../lib/ticket-report-order.ts';

test('ticket lists follow IIS user/time/match/summary and football market order',()=>{
 const base={user_id:7,time:'2099-01-01T12:00:00',match:'2',systotal:0};
 const rows=[
  {...base,id:'ft-goals',code:'23'}, {...base,id:'user-total',time:null,match:'',systotal:2},
  {...base,id:'ft-corners',code:'03'}, {...base,id:'serve',code:'71'},
  {...base,id:'h1-goals',code:'21'}, {...base,id:'match-total',code:'',systotal:1},
  {...base,id:'h1-corners',code:'01'}, {...base,id:'match-ten',match:'10',code:'23'},
  {...base,id:'older',time:'2098-12-31T12:00:00',code:'23'}, {...base,id:'other-user',user_id:8,code:'71'},
 ];
 const before=rows.map(r=>r.id);
 assert.deepEqual(orderTicketReport(rows).map(r=>r.id),['user-total','older','match-total','serve','h1-corners','h1-goals','ft-corners','ft-goals','match-ten','other-user']);
 assert.deepEqual(rows.map(r=>r.id),before);
});
test('Esport sorts game numbers numerically and preserves IIS market/outcome order',()=>{
 const codes=['G10.OU.O','G2.WIN.W','G2.FD.W','G2.FIRST.H','G2.HC.W','G2.OU.U','G2.FDEARTH.H','G2.OU.O','G2.FDT.H','G2.HC.H','G1.WIN.H','G2.FDCHEM.H','G2.MIN.O'];
 const rows=codes.map(code=>({code,user_id:7,time:'2099-01-01',match:'E1',systotal:0}));
 assert.deepEqual(orderTicketReport(rows).map(r=>r.code),['G1.WIN.H','G2.OU.O','G2.OU.U','G2.HC.H','G2.HC.W','G2.MIN.O','G2.FD.W','G2.FDT.H','G2.FDCHEM.H','G2.FDEARTH.H','G2.FIRST.H','G2.WIN.W','G10.OU.O']);
});
