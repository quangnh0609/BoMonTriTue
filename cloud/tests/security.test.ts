import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ticketXml,requireOrigin,id,legacyReportFilter} from '../lib/validation.ts';
import {signSession,verifySession} from '../lib/session-token.ts';
test('ticket XML escapes codes and preserves decimal amounts',()=>{
  assert.equal(ticketXml([{code:'A<&',money:'12.50'}]),'<details><item><code>A&lt;&amp;</code><money>12.50</money></item></details>');
});
test('invalid, duplicate and nonpositive tickets are rejected',()=>{
  for(const details of [[],[{code:'a',money:-1}],[{code:'a',money:'1e6'}],[{code:'a',money:'Infinity'}],[{code:'a',money:1},{code:'a',money:2}]]) assert.throws(()=>ticketXml(details));
});
test('cross-origin and missing-origin mutations are rejected',()=>{
  assert.doesNotThrow(()=>requireOrigin('https://example.com','https://example.com'));
  assert.throws(()=>requireOrigin('https://attacker.test','https://example.com'));
  assert.throws(()=>requireOrigin(null,'https://example.com'));
});
test('identity cannot use invalid IDs',()=>{
  for(const value of [0,-1,'x',1.5,Infinity])assert.throws(()=>id(value));
});
test('legacy report rejects quotes before reaching its dynamic SQL',()=>{
  assert.equal(legacyReportFilter('TEST_SEASON'),'TEST_SEASON');
  assert.throws(()=>legacyReportFilter("x'; SELECT 1;--"));
});
test('session verifies signature, audience and subject',async()=>{
  const secret='a'.repeat(48),token=await signSession(12,secret);
  assert.equal(await verifySession(token,secret),12);
  await assert.rejects(()=>verifySession(token+'x',secret));
  await assert.rejects(()=>verifySession(token,'b'.repeat(48)));
  await assert.rejects(()=>signSession(12,'short'));
});
