import 'server-only';
import { cookies } from 'next/headers';
import { query } from './db';
import { HttpError } from './validation';
import { signSession, verifySession } from './session-token';
export type User = { id: number; name: string; fullName: string; admin: boolean; showFee?: boolean };
export const COOKIE = 'bmt_session';
export async function currentUser(): Promise<User> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) throw new HttpError(401, 'Vui lòng đăng nhập.');
  let userId: number;
  try { userId = await verifySession(token, process.env.SESSION_SECRET); }
  catch { throw new HttpError(401, 'Phiên đăng nhập đã hết hạn.'); }
  const rows = await query('SELECT id, name, comment AS "fullName", admin FROM bmt.userinfo2 WHERE id=@id', { id: userId });
  if (rows.length !== 1) throw new HttpError(401, 'Tài khoản không hợp lệ.');
  return { ...rows[0], admin: Number(rows[0].admin) === 1, showFee: process.env.SHOW_FEE_COLUMN==='true' } as User;
}
export async function setSession(userId: number, remember = true) {
  const token = await signSession(userId, process.env.SESSION_SECRET);
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', ...(remember ? {maxAge: 43200} : {}) });
}
export function requireAdmin(user: User) {
  if (!user.admin) throw new HttpError(403, 'Chỉ quản trị viên được thực hiện thao tác này.');
}
