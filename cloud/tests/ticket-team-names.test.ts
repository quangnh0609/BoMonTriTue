import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ticketTeamNames} from '../lib/ticket-team-names.ts';

test('ticket reports resolve team names without changing stakes or partial words',()=>{
 const teams=[{team:'MU',team_name:'Manchester United'},{team:'WOL',team_name:'Wolverhampton Wanderers'},{team:'A+',team_name:'Team A Plus'}];
 const rows=['H1. MU +0.5 bàn','WOL giao bóng','MU vs WOL','Game 1. MU thắng','SUMU 2.75','A+ +0.5'].map(ticket_name=>({home:'MU',way:'WOL',ticket_name,money:50000}));
 rows[5].home='A+';
 const result=ticketTeamNames(rows,teams);
 assert.deepEqual(result.map(row=>row.ticket_name),['H1. Manchester United +0.5 bàn','Wolverhampton Wanderers giao bóng','Manchester United vs Wolverhampton Wanderers','Game 1. Manchester United thắng','SUMU 2.75','Team A Plus +0.5']);
 assert.ok(result.every(row=>row.money===50000));
 assert.equal(rows[0].ticket_name,'H1. MU +0.5 bàn');
});

test('unknown codes, blank totals and already named teams remain intact',()=>{
 const rows=[{home:'X',way:'Y',ticket_name:'X +0.5'},{home:'',way:'',ticket_name:'Player MU'},{home:'MU',way:'WOL',ticket_name:'Manchester United +0.5'}];
 assert.deepEqual(ticketTeamNames(rows,[{team:'MU',team_name:'Manchester United'}]),rows);
});
