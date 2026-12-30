import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {standingsSql} from '../lib/standings.ts';

test('standings include open payments in balance only and mirror them for the host',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`
   CREATE SCHEMA bmt;
   CREATE FUNCTION bmt.tracking_cutoff() RETURNS int LANGUAGE sql AS 'SELECT 1';
   CREATE TABLE bmt.userinfo2(id int,comment text);
   CREATE TABLE bmt.vbet_ticket_settled(user_id int,user_host int,code text,
     money_win numeric,balance numeric,fee numeric,clear int,filter_time int);
   INSERT INTO bmt.vbet_ticket_settled VALUES
     (1,2,'11',100000,0,5000,1,1),(1,2,'46',-25000,-25000,0,0,2),
     (1,2,'12',NULL,NULL,NULL,0,2),(1,2,'11',90000,90000,0,0,0),
     (1,2,'00',0,10000,0,0,2),(3,2,'00',0,50000,0,1,2),
     (3,2,'00',0,-8000,0,0,0);`);
  assert.deepEqual((await db.query(standingsSql)).rows,[
   {user_id:1,name:null,rate_of_win:0,money_win:75,balance:-15,fee:5},
   {user_id:2,name:null,rate_of_win:0,money_win:-75,balance:15,fee:0}
  ]);
  await db.exec("UPDATE bmt.vbet_ticket_settled SET clear=1 WHERE code='00'");
  assert.deepEqual((await db.query(standingsSql)).rows.map((r:any)=>[r.money_win,r.balance]),[[75,-25],[-75,25]]);
  await db.exec("UPDATE bmt.vbet_ticket_settled SET clear=1,balance=0 WHERE code='46'");
  assert.deepEqual((await db.query(standingsSql)).rows.map((r:any)=>[r.money_win,r.balance]),[[75,0],[-75,0]]);
 }finally{await db.close();}
});
