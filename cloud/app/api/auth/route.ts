import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { COOKIE, currentUser, setSession } from '@/lib/auth';
import { procedure } from '@/lib/db';
import { HttpError, requireOrigin, text } from '@/lib/validation';
import { limitLogin } from '@/lib/login-limit';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET() {
  try { return NextResponse.json(await currentUser(), { headers: { 'Cache-Control': 'no-store' } }); }
  catch (e) { return NextResponse.json({ error: e instanceof HttpError ? e.message : 'Không kết nối được database.' }, { status: e instanceof HttpError ? e.status : 503 }); }
}
export async function POST(req: NextRequest) {
  try {
    requireOrigin(req.headers.get('origin'), process.env.APP_ORIGIN || req.nextUrl.origin);
    const body = await req.json();
    if (body.action === 'logout') { (await cookies()).delete(COOKIE); return NextResponse.json({ ok: true }); }
    const username = text(body.username, 30).toUpperCase();
    const password = text(body.password, 256);
    if (!username || !password) throw new HttpError(400, 'Nhập tên đăng nhập và mật khẩu.');
    await limitLogin(username);
    // Preserve compatibility with the current SQL login procedure during migration.
    const rows = await procedure('bet_login', { username, password: createHash('md5').update(password, 'utf8').digest('hex') });
    if (!rows.length) throw new HttpError(401, 'Tên đăng nhập hoặc mật khẩu không đúng.');
    await setSession(Number(rows[0].id), body.remember !== undefined && body.remember !== false);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (!(e instanceof HttpError)) console.error('Authentication failed', e instanceof Error ? e.name : 'Unknown');
    return NextResponse.json({ error: e instanceof HttpError ? e.message : 'Không kết nối được database. Kiểm tra cấu hình hoặc thử lại.' }, { status: e instanceof HttpError ? e.status : 503 });
  }
}
