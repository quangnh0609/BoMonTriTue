import 'server-only';
import { createHash } from 'node:crypto';
import { query } from './db';
import { HttpError } from './validation';
export async function limitLogin(username: string) {
  if(process.env.NODE_ENV!=='production'&&process.env.DEV_SKIP_LOGIN_THROTTLE==='true')return;
  const bucket=createHash('sha256').update(username).digest('hex');
  const rows=await query(`
    INSERT INTO bmt.cloud_login_attempt AS target(bucket,window_start,attempts)
    VALUES (@bucket,CURRENT_TIMESTAMP,1)
    ON CONFLICT(bucket) DO UPDATE SET
      attempts=CASE WHEN target.window_start<CURRENT_TIMESTAMP-interval '15 minutes' THEN 1 ELSE target.attempts+1 END,
      window_start=CASE WHEN target.window_start<CURRENT_TIMESTAMP-interval '15 minutes' THEN CURRENT_TIMESTAMP ELSE target.window_start END
    RETURNING attempts`,{bucket});
  if(Number(rows[0]?.attempts)>10)throw new HttpError(429,'Đăng nhập quá nhiều lần. Vui lòng thử lại sau 15 phút.');
}
