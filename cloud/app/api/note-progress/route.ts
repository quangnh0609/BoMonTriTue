import {queryParams,schema} from '@/lib/db';
import {progressResponse} from '@/lib/note-progress-api';

export const runtime='nodejs';
export async function POST(req:Request){
 if(process.env.VERCEL_ENV!=='production'||schema!=='bmt_production'||
    req.headers.get('host')!=='bo-mon-tri-tue.vercel.app')return new Response(null,{status:404});
 return progressResponse(req,queryParams);
}
