import {createRemoteJWKSet,jwtVerify,type JWTVerifyGetKey} from 'jose';
import {HttpError} from './validation.ts';

// Only this private control repository may receive the task and its output.
const repo='quangnh0609/BoMonTriTue-Codex';
const branch='main';
const workflow='bmt-notes.yml';
const issuer='https://token.actions.githubusercontent.com';
const keys=createRemoteJWKSet(new URL(issuer+'/.well-known/jwks'));
export const audience='https://bo-mon-tri-tue.vercel.app/api/note-cloud';
export const runsUrl='https://github.com/'+repo+'/actions/runs/';
const repoApi='https://api.github.com/repos/'+repo;

export function cloudToken(){
 const token=process.env.BMT_GITHUB_ACTIONS_TOKEN?.trim();
 if(!token || process.env.VERCEL_ENV!=='production' ||
    process.env.APP_ORIGIN?.replace(/\/$/,'')!==new URL(audience).origin)return null;
 return token;
}

// Recheck visibility before each dispatch in case someone made the runner public.
export async function dispatchCloud(id:string,token:string,send=fetch):Promise<string>{
 const headers={Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2026-03-10'};
 const config=await send(repoApi,{headers,redirect:'error',signal:AbortSignal.timeout(8000),cache:'no-store'});
 if(!config.ok)throw new HttpError(502,'Không truy cập được kho BoMonTriTue-Codex ('+config.status+'). Kiểm tra kho riêng tư và quyền của token.');
 const metadata=await config.json();
 if(metadata.private!==true||metadata.full_name!==repo||metadata.default_branch!==branch)
  throw new HttpError(503,'BoMonTriTue-Codex phải là kho riêng tư có nhánh mặc định main.');
 // Only the opaque reservation ID goes into GitHub event metadata.
 const response=await send(repoApi+'/actions/workflows/'+workflow+'/dispatches',{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),cache:'no-store',
  headers:{...headers,'Content-Type':'application/json'},
  body:JSON.stringify({ref:branch,inputs:{job:id}})
 });
 if(!response.ok)throw new HttpError(502,'GitHub từ chối chạy Codex ('+response.status+'). Kiểm tra quyền Actions và workflow bmt-notes.yml.');
 const run=(await response.json()).workflow_run_id;
 if(!Number.isSafeInteger(run)||run<1)throw new Error('Missing workflow run ID');
 return String(run);
}

// A GitHub-issued identity is short lived and only granted to the control jobs.
export async function verifyRunner(auth:string|null,getKey:JWTVerifyGetKey=keys){
 try{
  if(!auth?.startsWith('Bearer ')||auth.length>16384)throw new Error();
  const {payload:p}=await jwtVerify(auth.slice(7),getKey,{
   issuer,audience,algorithms:['RS256'],maxTokenAge:'5m',requiredClaims:['exp','iat']
  });
  const ref='refs/heads/'+branch;
  if(p.repository!==repo || p.ref!==ref || p.workflow_ref!==repo+'/.github/workflows/'+workflow+'@'+ref ||
    p.event_name!=='workflow_dispatch' || p.runner_environment!=='github-hosted' ||
    p.repository_visibility!=='private' || p.run_attempt!=='1' ||
    typeof p.run_id!=='string'||!/^[1-9]\d{0,19}$/.test(p.run_id)||
    typeof p.sha!=='string'||!/^[0-9a-f]{40}$/.test(p.sha))throw new Error();
  return {run:p.run_id};
 }catch{throw new HttpError(401,'Không xác thực được workflow.');}
}
