import {writeFile,access} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
try{await access('.env.local');throw new Error('.env.local already exists; refusing overwrite.');}catch(e){if(e.code!=='ENOENT')throw e;}
try{process.loadEnvFile('.env.sqlserver.local');}catch{}
process.loadEnvFile('.env.neon.local');
const direct=new URL(process.env.DIRECT_DATABASE_URL||process.env.DATABASE_URL);
direct.searchParams.set('sslmode','verify-full');
const pooled=new URL(direct);if(!pooled.hostname.includes('-pooler'))pooled.hostname=pooled.hostname.replace('.', '-pooler.');
const values={DATABASE_URL:pooled.toString(),DIRECT_DATABASE_URL:direct.toString(),BMT_SCHEMA:'bmt_trial',SESSION_SECRET:process.env.SESSION_SECRET||randomBytes(48).toString('base64url'),APP_ORIGIN:'http://127.0.0.1:3000'};
await writeFile('.env.local',Object.entries(values).map(([k,v])=>k+'='+JSON.stringify(v).replaceAll('$','\\$')).join('\n'));
console.log('Prepared ignored local Neon environment; application uses pooled URL.');
