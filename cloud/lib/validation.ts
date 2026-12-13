export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}
export function text(value: unknown, max = 128): string {
  if (typeof value !== 'string' || value.length > max) throw new HttpError(400, 'Dữ liệu không hợp lệ.');
  return value.trim();
}
export function id(value: unknown): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 1) throw new HttpError(400, 'Mã người dùng không hợp lệ.');
  return n;
}
export function legacyReportFilter(value: unknown) {
  const result=value==null?'':text(value,128);
  // The legacy report builds dynamic SQL internally; outer SQL parameters alone
  // do not protect that internal concatenation.
  if(/['\u0000]/.test(result))throw new HttpError(400,'Bộ lọc chứa ký tự không được hỗ trợ.');
  return result;
}
export function escapeXml(value: unknown) {
  return String(value ?? '').replace(/[<>&"']/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[char]!);
}
export function ticketXml(value: unknown) {
  if (!Array.isArray(value) || !value.length || value.length > 200) throw new HttpError(400, 'Chọn ít nhất một kèo.');
  const seen = new Set<string>();
  const items = value.map(item => {
    const code = text(item?.code, 100);
    const raw = String(item?.money);
    if (!code || seen.has(code) || !/^\d{1,12}(\.\d{1,2})?$/.test(raw) || Number(raw) <= 0)
      throw new HttpError(400, 'Mã kèo hoặc số tiền không hợp lệ.');
    seen.add(code);
    return `<item><code>${escapeXml(code)}</code><money>${raw}</money></item>`;
  });
  return `<details>${items.join('')}</details>`;
}
export function requireOrigin(origin: string | null, expected: string) {
  if (!origin || origin !== new URL(expected).origin) throw new HttpError(403, 'Yêu cầu không hợp lệ.');
}
