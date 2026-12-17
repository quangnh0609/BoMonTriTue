import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { operate } from '@/lib/operations';
import { HttpError, requireOrigin, text } from '@/lib/validation';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
export async function POST(req: NextRequest) {
  let savingMatch=false;
  try {
    requireOrigin(req.headers.get('origin'),process.env.APP_ORIGIN || req.nextUrl.origin);
    if(Number(req.headers.get('content-length')||0)>200000) throw new HttpError(413,'Dữ liệu quá lớn.');
    const user=await currentUser();
    const body=await req.json();
    savingMatch=body?.action==='match-result';
    const data=await operate(text(body.action,64),body,user);
    return NextResponse.json({data},{headers:{'Cache-Control':'no-store'}});
  } catch(e) {
    const code=(e as {code?:string})?.code;
    if(!(e instanceof HttpError)&&code&&(code==='P0001'||code==='42501'||code.startsWith('22')||code.startsWith('23'))){
      return NextResponse.json({error:code==='P0001'||code==='42501'?(e as Error).message:'Dữ liệu không hợp lệ hoặc trùng lặp.'},{status:code==='42501'?403:400});
    }
    if(!(e instanceof HttpError)) console.error('Operation failed',savingMatch?'match-result':'other',e instanceof Error?e.name:'Unknown',code || '');
    if(process.env.NODE_ENV==='development' && e instanceof Error) console.error(e.message);
    if(savingMatch&&!(e instanceof HttpError)){
      const ref=code&&/^[A-Z0-9_]{5,24}$/.test(code)?code:'UNKNOWN';
      const message=ref==='57014'?'Truy vấn lưu kết quả bị hủy hoặc quá thời gian.':
        ['55P03','40P01','40001'].includes(ref)?'Có xung đột khi cập nhật trận đấu. Vui lòng tải lại trận.':
        'Chưa xác nhận được kết quả đã lưu. Vui lòng tải lại trận để kiểm tra.';
      return NextResponse.json({error:message+' Mã lỗi: '+ref},{status:503,headers:{'Cache-Control':'no-store'}});
    }
    return NextResponse.json({error:e instanceof HttpError?e.message:'Không thực hiện được. Kiểm tra kết nối database hoặc liên hệ quản trị viên.'},{status:e instanceof HttpError?e.status:503,headers:{'Cache-Control':'no-store'}});
  }
}
