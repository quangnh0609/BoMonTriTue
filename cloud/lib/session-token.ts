import { SignJWT, jwtVerify } from 'jose';
export function sessionKey(secret: string | undefined) {
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must contain at least 32 characters.');
  return new TextEncoder().encode(secret);
}
export async function signSession(userId: number, secret: string | undefined) {
  return new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(String(userId))
    .setIssuer('bomontritue').setAudience('bomontritue-web').setIssuedAt().setExpirationTime('12h').sign(sessionKey(secret));
}
export async function verifySession(token: string, secret: string | undefined) {
  const result = await jwtVerify(token, sessionKey(secret), { algorithms: ['HS256'], issuer: 'bomontritue', audience: 'bomontritue-web' });
  const userId = Number(result.payload.sub);
  if (!Number.isSafeInteger(userId) || userId < 1) throw new Error('Invalid subject');
  return userId;
}
