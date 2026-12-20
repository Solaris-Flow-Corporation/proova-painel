export function canReuseSession(
  user: { email: string | null } | null | undefined,
  address: string,
  reauth: boolean,
) {
  return !reauth && !!user?.email && user.email.toLowerCase() === address.trim().toLowerCase();
}
