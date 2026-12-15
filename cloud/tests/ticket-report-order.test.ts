import {test} from 'node:test';
import assert from 'node:assert/strict';
import {orderTicketReport,orderCopyTickets} from '../lib/ticket-report-order.ts';

test('copy tickets follow report ordering while retaining submitted codes and amounts',()=>{
 const codes=['23.O','G2.WIN.W','03.O','71.W','21.U','G2.HC.W','G2.OU.O','01.O'];
 const rows=codes.map(code=>({match:'1',time:'2099-01-01',code,money:'50000'}));
 const report=rows.map(row=>({...row,code:/^\d/.test(row.code)?row.code.split('.')[0]:row.code,original:row.code}));
 assert.deepEqual(orderCopyTickets(rows).map(row=>row.code),orderTicketReport(report).map(row=>row.original));
 assert.ok(orderCopyTickets(rows).every(row=>rows.includes(row)&&row.money==='50000'));
 assert.deepEqual(rows.map(row=>row.code),codes);
 assert.deepEqual(orderCopyTickets(rows.filter(row=>!row.code.startsWith('G'))).map(row=>row.code),['71.W','01.O','21.U','03.O','23.O']);
});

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
