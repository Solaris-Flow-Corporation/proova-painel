/** Chamadas do navegador para /api/blog/*, sempre com o ID token do Firebase (o servidor confere admin e lista). */
export class BlogApiError extends Error {
  constructor(message: string, public status: number, public details?: string[]) { super(message); }
}

export type DeployState = 'triggered' | 'not_configured' | 'failed' | 'skipped';

type TokenUser = { getIdToken: () => Promise<string> };

export async function blogFetch<T>(user: TokenUser | null | undefined, path: string, init: RequestInit = {}): Promise<T> {
  if (!user) throw new BlogApiError('Você precisa estar logado.', 401);
  const token = await user.getIdToken();
  const res = await fetch(path, { ...init, cache: 'no-store', headers: { 'Content-Type': 'application/json', ...(init.headers || {}), Authorization: `Bearer ${token}` } });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const fallback = res.status === 401 || res.status === 403 ? 'Sem permissão para esta ação. Entre de novo no painel.' : 'Não foi possível falar com o servidor.';
    throw new BlogApiError(data?.message || fallback, res.status, data?.details);
  }
  return data as T;
}

/** Texto do aviso depois de salvar/publicar, conforme o que aconteceu com o deploy do blog. */
export function deployNotice(deploy: DeployState, nowPublished: boolean): { title: string; description: string; variant?: 'destructive' } {
  switch (deploy) {
    case 'triggered':
      return { title: nowPublished ? 'Publicado!' : 'Atualizado!', description: 'O blog está sendo atualizado e a mudança aparece em cerca de 1 a 2 minutos.' };
    case 'not_configured':
      return { title: 'Salvo no banco', description: 'O deploy automático do blog não está configurado (BLOG_DEPLOY_HOOK_URL). A mudança só aparece no site no próximo deploy.', variant: 'destructive' };
    case 'failed':
      return { title: 'Salvo, mas o blog não foi atualizado', description: 'Não consegui pedir o deploy à Vercel. Na lista de artigos, use "Atualizar blog agora".', variant: 'destructive' };
    default:
      return { title: 'Rascunho salvo', description: 'Rascunhos não aparecem no blog.' };
  }
}
