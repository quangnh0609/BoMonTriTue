import {test} from 'node:test';
import assert from 'node:assert/strict';
import {decimalText,decimalDraft,validDecimal} from '../lib/decimal.ts';
import {editPreviewMarkets} from '../lib/web-preview-edits.ts';
test('persisted decimals are compact without padding',()=>{
 assert.equal(decimalText('0.9000'),'0.9');
 assert.equal(decimalText('2.0000'),'2');
 assert.equal(decimalText('1.2345'),'1.23');
 assert.equal(decimalText('1.2340',3),'1.234');
 assert.equal(decimalText('3.0000',0),'3');
 assert.equal(decimalText(null),'');
});
test('drafts preserve separators and typed zeros within the precision limit',()=>{
 for(const value of ['','-','1.','1,','1.2','1.20'])assert.ok(decimalDraft(value,2));
 assert.equal(decimalDraft('1.234',2),false);
 assert.ok(decimalDraft('1.234',3));
 assert.equal(decimalDraft('1.2345',3),false);
 assert.equal(decimalDraft('1.1',0),false);
 assert.ok(validDecimal('1.2300',2));
 assert.equal(validDecimal('1.234',2),false);
 assert.equal(validDecimal('2.5',0),false);
 assert.ok(validDecimal('2',0));
 assert.equal(validDecimal('Infinity',3),false);
});
test('import preview rejects prices beyond two decimals',()=>{
 assert.throws(()=>editPreviewMarkets([{code:'23',name:'FT',line:2.5,home:.9,away:.9,bookmaker:'Book'}],{'test:23':{home:'0.901'}},'test'),/2 chữ số/);
});
