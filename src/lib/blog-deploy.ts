/**
 * Pede à Vercel um novo deploy do blog (o build lê o Firestore e gera as páginas).
 * A URL do Deploy Hook (BLOG_DEPLOY_HOOK_URL) é SECRETA: quem a conhece dispara deploys. Nunca vai para o navegador.
 */
export type DeployResult = 'triggered' | 'not_configured' | 'failed';

export function isValidDeployHook(url: string | undefined): url is string {
  if (!url) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname === 'api.vercel.com' && u.pathname.startsWith('/v1/integrations/deploy/');
  } catch { return false; }
}

export async function triggerBlogDeploy(fetchImpl: typeof fetch = fetch): Promise<DeployResult> {
  const url = process.env.BLOG_DEPLOY_HOOK_URL;
  if (!url) return 'not_configured';
  if (!isValidDeployHook(url)) return 'failed';
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetchImpl(url, { method: 'POST', signal: ctrl.signal });
    return res.ok ? 'triggered' : 'failed';
  } catch {
    return 'failed';
  } finally {
    clearTimeout(timer);
  }
}
