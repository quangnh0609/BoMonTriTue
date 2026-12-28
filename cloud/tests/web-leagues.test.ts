import assert from 'node:assert/strict';
import test from 'node:test';
import {webLeagues} from '../lib/web-leagues.ts';

const name = 'Primeira Liga (Bồ Đào Nha)';
const portugal = {country:{name:'Portugal'}, league:{id:94,name:'Primeira Liga'}};

test('API-Football chỉ lấy đúng Primeira Liga của Bồ Đào Nha', () => {
  const rows = [portugal, {...portugal,country:{name:'Brazil'}},
    {country:{name:'Portugal'},league:{id:95,name:'Segunda Liga'}}];
  assert.deepEqual(webLeagues('api-football',rows), [{id:'94',name}]);
  assert.deepEqual(webLeagues('api-football',[portugal,portugal]), []);
  assert.deepEqual(webLeagues('api-football',[]), []);
});

test('The Odds API có Primeira Liga một lần và giữ Ngoại hạng Anh', () => {
  const leagues = webLeagues('the-odds-api');
  assert.deepEqual(leagues.filter(l=>l.name===name), [{id:'soccer_portugal_primeira_liga',name}]);
  assert.ok(leagues.some(l=>l.id==='soccer_epl'));
});
