// The report omits ownership. Resolve it from the same records as ticket_command.
export const ticketReportSql=`
 SELECT r AS report,
   CASE WHEN r->>'code'='46' THEN 'champion' WHEN e.match_id IS NOT NULL THEN 'esport'
        WHEN f.match IS NOT NULL THEN 'football' END AS ticket_kind,
   CASE WHEN r->>'code'='00' THEN p.user_host
        WHEN r->>'code'='46' AND r->>'rowBold'='1' THEN
          (SELECT min(g.user_host) FROM bmt.bet_champion g
           WHERE g.season=r->>'season' AND g.time=(r->>'time')::timestamp)
        WHEN r->>'code'='46' THEN c.user_host
        ELSE coalesce(e.created_by,f.user_host) END AS ticket_host,
   CASE WHEN r->>'code'='00' THEN false
        WHEN r->>'code'='46' THEN c.time_lock>bmt.business_now() AND c.result_win IS NULL
        WHEN e.match_id IS NOT NULL THEN e.match_time>bmt.business_now()
        ELSE f.time>bmt.business_now() AND r->>'result_home' IS NULL AND r->>'result_way' IS NULL END AS own_delete
 FROM bmt.bet_ticket_result(@p::jsonb) AS rows(r)
 LEFT JOIN bmt.bet_match_total f ON f.match=r->>'match' AND r->>'code' NOT IN ('00','46')
 LEFT JOIN bmt.bet_esport_match e ON e.match_id=r->>'match' AND r->>'code' NOT IN ('00','46')
 LEFT JOIN bmt.bet_payment p ON p.id=CASE WHEN r->>'code'='00' THEN (r->>'match')::integer END
 LEFT JOIN bmt.bet_champion c ON c.id=CASE WHEN r->>'code'='46' THEN right(r->>'match',6)::integer END
`;

export function ticketPermissions(row:Record<string,any>,user:{id:number;admin:boolean}){
 const manager=user.admin||Number(row.ticket_host)===user.id;
 const total=String(row.rowBold)==='1';
 const detail=!total&&!!row.code&&!!row.match&&Number(row.user_id)>0;
 const settled=row.code==='00'?Number(row.clear)!==1:
   /^G.*\./.test(row.code)?!!row.result_name:row.result_home!=null;
 return {
   remove:detail&&(manager||(Number(row.user_id)===user.id&&row.own_delete===true)),
   settle:detail&&manager&&settled,
   bulk:total&&manager&&!!row.match&&Number(row.user_id)>0
 };
}
