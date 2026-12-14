import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reconcileRows,listRowKey} from '../lib/list-updates.ts';
test('mutation updates preserve existing order and unchanged row objects',()=>{
 const a={match:'1',status:2},b={match:'2',status:2};
 const updated={match:'1',status:4};
 const result=reconcileRows([a,b],[{...b},updated],row=>listRowKey('matches',row));
 assert.deepEqual(result,[updated,b]);
 assert.equal(result[1],b);
});
test('creates and deletes update the list without losing unrelated rows',()=>{
 const a={id:1},b={id:2},c={id:3};
 assert.deepEqual(reconcileRows([a,b],[c,{...b}],row=>listRowKey('payments',row)),[c,b]);
 assert.deepEqual(reconcileRows([a],[],row=>String(row.id)),[]);
});
test('duplicate report rows remain distinct when reconciling',()=>{
 const rows=[{code:'',money:10},{code:'',money:20}];
 const result=reconcileRows(rows,[{code:'',money:15},{code:'',money:20}],row=>row.code);
 assert.equal(result.length,2);
 assert.equal(result[0].money,15);
 assert.equal(result[1],rows[1]);
});
