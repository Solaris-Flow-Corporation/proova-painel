import { signOut, type Auth } from 'firebase/auth';

/** Sair do painel: encerra o login do Firebase e apaga o cookie de sessão. */
export async function logoutPanel(auth: Auth) {
  try { await signOut(auth); } catch { /* ignore */ }
  try { await fetch('/api/session', { method: 'DELETE' }); } catch { /* ignore */ }
  window.location.href = '/login';
}
