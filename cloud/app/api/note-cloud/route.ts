import {cloudToken,verifyRunner} from '@/lib/note-cloud-github';
import {handleRunner} from '@/lib/note-cloud';
import {HttpError} from '@/lib/validation';

export const runtime='nodejs';
export const dynamic='force-dynamic';

// Machine endpoint. Browser cookies and user-supplied branch/run IDs are never accepted.
export async function POST(req:Request){
 try{
  if(!cloudToken())return new Response(null,{status:404});
  const identity=await verifyRunner(req.headers.get('authorization'));
  if(!req.headers.get('content-type')?.startsWith('application/json')||
     Number(req.headers.get('content-length')||0)>65536)return new Response(null,{status:400});
  const body=await req.json().catch(()=>null);
  if(!body||typeof body!=='object'||Array.isArray(body))return new Response(null,{status:400});
  const result=await handleRunner(identity,body);
  return Response.json(result,{headers:{'Cache-Control':'no-store'}});
 }catch(error){
  return new Response(null,{status:error instanceof HttpError?error.status:503});
 }
}
