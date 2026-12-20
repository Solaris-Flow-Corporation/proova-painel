import { isAllowedEmail } from './allowlist';

type Identity = { uid: string; email?: string };

export async function authorizePanel(
  input: unknown,
  identity: Identity,
  readAdmin: (uid: string) => Promise<unknown>,
): Promise<string | null> {
  if (typeof input !== 'string') return null;
  const email = input.trim().toLowerCase();
  if (!isAllowedEmail(email) || identity.email?.trim().toLowerCase() !== email) return null;
  return (await readAdmin(identity.uid)) === true ? email : null;
}
