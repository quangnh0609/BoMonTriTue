// Read-only compatibility checks. Does not execute login or mutation procedures.
import sql from 'mssql';
const pool=await sql.connect({server:process.env.AZURE_SQL_SERVER,port:Number(process.env.AZURE_SQL_PORT||1433),database:process.env.AZURE_SQL_DATABASE,user:process.env.AZURE_SQL_USER,password:process.env.AZURE_SQL_PASSWORD,options:{encrypt:true,trustServerCertificate:process.env.SQL_LOCAL_TRUST_CERTIFICATE==='true',instanceName:process.env.SQL_LOCAL_INSTANCE,useUTC:true},connectionTimeout:10000,requestTimeout:25000});
try {
  const inventory=await pool.request().query("SELECT type,COUNT(*) count FROM sys.objects WHERE is_ms_shipped=0 AND type IN ('U','P','V','FN','TR') GROUP BY type");
  console.log('Object inventory:',inventory.recordset);
  const identities=await pool.request().query('SELECT TOP(1) id FROM dbo.userinfo2 ORDER BY admin DESC,id');
  const userId=identities.recordset[0]?.id;
  if(!userId)throw new Error('No account available for read-only checks.');
  const calls=[['bet_print',{}],['bet_matches',{}],['bet_esport_matches',{}],['bet_champions',{}],['bet_table',{}],['bet_ticket_user',{userID:userId}],['bet_ticket_copy',{user_id:userId}],['bet_ticket_result',{user_id:userId,match:'',season:'',type:'0',clear:'2',result:'2',df:null,dt:null,zcInssert:''}]];
  for(const [name,params] of calls){const r=pool.request();for(const [key,value]of Object.entries(params))r.input(key,value);const result=await r.execute(name);console.log(`${name}: OK (${result.recordset?.length??0} rows)`);}
  const refs=await pool.request().query('SELECT COUNT(*) count FROM sys.sql_expression_dependencies WHERE referenced_database_name IS NOT NULL OR referenced_server_name IS NOT NULL');
  console.log('Cross-database/server dependencies:',refs.recordset[0].count);
}finally{await pool.close();}
