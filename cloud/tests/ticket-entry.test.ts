import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ticketOptionOrder,ticketEntryLabel,updateTicketAmounts} from '../lib/ticket-entry.ts';
import {ticketXml} from '../lib/validation.ts';

test('serve labels show the team and action without the repeated market prefix',()=>{
 for(const side of ['H','W']){
  assert.equal(ticketEntryLabel('football',`71.${side}`,'Giao bóng. ABC giao bóng (tỷ lệ 0.90)'),'ABC giao bóng');
  assert.equal(ticketEntryLabel('football',`71.${side}`,'ABC giao bóng'),'ABC giao bóng');
 }
});

test('1X2 preserves all stakes and displays each quoted price once',()=>{
 for(const period of ['41','42','43']){
  let amounts:Record<string,string>={};
  for(const [side,name,rate] of [['H','A','1.85'],['D','Hòa','2.3'],['W','B','3.1']]){
   const code=period+'.'+side;
   amounts=updateTicketAmounts(amounts,'football',code,'50000');
   assert.equal(ticketEntryLabel('football',code,name+' ('+rate+'00) (tỷ lệ '+rate+')'),name+' ('+rate+')');
  }
  assert.deepEqual(Object.values(amounts),['50000','50000','50000']);
  assert.doesNotThrow(()=>ticketXml(Object.entries(amounts).map(([code,money])=>({code,money}))));
 }
 assert.equal(ticketEntryLabel('football','43.D','FT. Hòa (tỷ lệ 2.30)'),'FT. Hòa (2.3)');
});

test('two-way markets still clear the opposite side and hide the price',()=>{
 for(const [a,b] of [['23.O','23.U'],['31.H','31.W'],['71.H','71.W']]){
  assert.deepEqual(updateTicketAmounts({[a]:'50000','43.D':'10000'},'football',b,'20000'),{[a]:'0',[b]:'20000','43.D':'10000'});
  assert.equal(ticketEntryLabel('football',a,'A (tỷ lệ 0.90)'),'A');
 }
});

test('under precedes over in football and esports while draws stay last',()=>{
 for(const market of ['23','G1.OU','G2.MIN','G3.DOU','G6.OU']){
  assert.ok(ticketOptionOrder(market+'.U')<ticketOptionOrder(market+'.O'));
 }
 assert.equal(ticketOptionOrder('43.H'),ticketOptionOrder('43.W'));
 assert.ok(ticketOptionOrder('43.D')>ticketOptionOrder('43.W'));
});
