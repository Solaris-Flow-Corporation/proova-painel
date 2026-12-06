/**
 * Cookie assinado "este navegador é de alguém da lista". Só o servidor emite (em /api/session, depois de
 * checar login + e-mail permitido + isAdmin). O middleware (Edge) confere assinatura, validade e,
 * de novo, se o e-mail ainda está na lista. Formato: <email em hex>.<expira>.<assinatura>
 */
export const SESSION_COOKIE = 'painel_sess';
export const SESSION_MAX_AGE = 12 * 3600; // segundos

export function sessionSecret(): string {
  return process.env.SESSION_SECRET || '';
}

const toHex = (bytes: Uint8Array) => Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
const emailHex = (email: string) => toHex(new TextEncoder().encode(email.toLowerCase()));
const emailFromHex = (hex: string) => {
  try {
    const bytes = new Uint8Array((hex.match(/.{2}/g) || []).map((h) => parseInt(h, 16)));
    return new TextDecoder().decode(bytes);
  } catch { return ''; }
};

async function hmacHex(secret: string, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toHex(new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg))));
}

export async function signSession(email: string, secret: string, now = Date.now()): Promise<string> {
  const exp = Math.floor(now / 1000) + SESSION_MAX_AGE;
  const head = `${emailHex(email)}.${exp}`;
  return `${head}.${await hmacHex(secret, head)}`;
}

/** Devolve o e-mail da sessão se o cookie é válido; senão null. */
export async function verifySession(value: string | undefined, secret: string, now = Date.now()): Promise<string | null> {
  if (!value || !secret) return null;
  const [hex, exp, sig] = value.split('.');
  if (!hex || !exp || !sig || !(Number(exp) * 1000 >= now)) return null;
  const expected = await hmacHex(secret, `${hex}.${exp}`);
  if (expected.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0 ? emailFromHex(hex) || null : null;
}
