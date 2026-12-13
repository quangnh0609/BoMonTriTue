import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { operate } from '@/lib/operations';
import { HttpError, requireOrigin, text } from '@/lib/validation';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
export async function POST(req: NextRequest) {
  try {
    requireOrigin(req.headers.get('origin'),process.env.APP_ORIGIN || req.nextUrl.origin);
    if(Number(req.headers.get('content-length')||0)>200000) throw new HttpError(413,'Dữ liệu quá lớn.');
    const user=await currentUser();
    const body=await req.json();
    const data=await operate(text(body.action,64),body,user);
    return NextResponse.json({data},{headers:{'Cache-Control':'no-store'}});
  } catch(e) {
    const code=(e as {code?:string})?.code;
    if(!(e instanceof HttpError)&&code&&(code==='P0001'||code==='42501'||code.startsWith('22')||code.startsWith('23'))){
      return NextResponse.json({error:code==='P0001'||code==='42501'?(e as Error).message:'Dữ liệu không hợp lệ hoặc trùng lặp.'},{status:code==='42501'?403:400});
    }
    if(!(e instanceof HttpError)) console.error('Operation failed',e instanceof Error?e.name:'Unknown', (e as {code?:string})?.code || '');
    if(process.env.NODE_ENV==='development' && e instanceof Error) console.error(e.message);
    return NextResponse.json({error:e instanceof HttpError?e.message:'Không thực hiện được. Kiểm tra kết nối database hoặc liên hệ quản trị viên.'},{status:e instanceof HttpError?e.status:503,headers:{'Cache-Control':'no-store'}});
  }
}
