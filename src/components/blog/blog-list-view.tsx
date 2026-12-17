'use client';

import Link from 'next/link';
import { AlertTriangle, ExternalLink, Loader2, PenSquare, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import type { BlogApiError } from '@/lib/blog-client';
import { templateById } from '@/lib/blog-templates';
import { postUrl } from '@/lib/blog-posts';
import type { PostSummary } from '@/lib/blog-service';

const fmt = (ms: number | null) => (ms ? new Date(ms).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');

type Props = {
  posts: PostSummary[] | null;
  error: BlogApiError | null;
  deployConfigured: boolean;
  /** "deploy" ou o slug do artigo em andamento; null = nada em andamento */
  busy: string | null;
  onRedeploy: () => void;
  onRemove: (p: PostSummary) => void;
};

/** Só desenha a lista de artigos (sem buscar dados), para ficar simples de manter e de testar. */
export function BlogListView({ posts, error, deployConfigured, busy, onRedeploy, onRemove }: Props) {
  const notConfigured = error?.status === 503;
  return (
    <>
        <header className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="space-y-1">
            <h1 className="flex items-center gap-3 font-headline text-2xl font-bold tracking-tight md:text-3xl">
              <span className="rounded-xl bg-primary/10 p-2.5 text-primary"><PenSquare className="h-6 w-6" /></span> Blog
            </h1>
            <p className="text-sm font-medium text-muted-foreground">Escreva, publique e gerencie os artigos do blog do Proova AI.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={onRedeploy} disabled={busy !== null || notConfigured} className="rounded-xl">
              {busy === 'deploy' ? <Loader2 className="animate-spin" /> : <RefreshCw />} Atualizar blog agora
            </Button>
            <Button asChild className="rounded-xl font-bold"><Link href="/blog/novo"><Plus /> Novo artigo</Link></Button>
          </div>
        </header>

        {notConfigured && (
          <div role="alert" className="space-y-2 rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-sm">
            <p className="flex items-center gap-2 font-bold text-red-700 dark:text-red-300"><AlertTriangle className="h-4 w-4" /> O banco do blog ainda não está configurado neste painel</p>
            <p className="text-red-700/90 dark:text-red-300/90">{error?.message}</p>
            <p className="text-muted-foreground">Defina a variável <code className="rounded bg-muted px-1">BLOG_FIREBASE_SERVICE_ACCOUNT</code> (chave da conta de serviço do projeto do blog) nas variáveis de ambiente da hospedagem do painel e faça um novo deploy.</p>
          </div>
        )}
        {error && !notConfigured && <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-sm font-medium text-red-700 dark:text-red-300">{error.message}</div>}
        {!notConfigured && !error && posts && !deployConfigured && (
          <div className="flex gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-800 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>O deploy automático não está configurado (<code className="rounded bg-muted px-1">BLOG_DEPLOY_HOOK_URL</code>). Os artigos são salvos no banco, mas só aparecem no site depois do próximo deploy do blog.</p>
          </div>
        )}

        {posts === null ? (
          <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-[1.5rem]" />)}</div>
        ) : posts.length === 0 && !error ? (
          <div className="flex flex-col items-center justify-center rounded-[2rem] border-2 border-dashed bg-muted/20 py-20 text-center">
            <PenSquare className="mb-4 h-12 w-12 opacity-30" />
            <p className="text-sm font-bold">Nenhum artigo no banco ainda</p>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground">Os 3 artigos originais do blog continuam no ar e não aparecem aqui. Os novos que você escrever ficam nesta lista.</p>
            <Button asChild className="mt-5 rounded-xl font-bold"><Link href="/blog/novo"><Plus /> Escrever o primeiro artigo</Link></Button>
          </div>
        ) : (
          <ul className="space-y-3">
            {posts.map((p) => (
              <li key={p.slug} className="flex flex-col gap-4 rounded-[1.5rem] border bg-card p-5 shadow-sm transition-shadow hover:shadow-md sm:flex-row sm:items-center">
                <Link href={`/blog/${p.slug}`} className="min-w-0 flex-1 space-y-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <div className="flex flex-wrap items-center gap-2">
                    {p.status === 'published'
                      ? <Badge className="bg-green-600/15 text-[10px] font-black uppercase tracking-widest text-green-700 hover:bg-green-600/15 dark:text-green-400">Publicado</Badge>
                      : <Badge variant="secondary" className="text-[10px] font-black uppercase tracking-widest">Rascunho</Badge>}
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{p.category || templateById(p.template).label}</span>
                  </div>
                  <p className="truncate text-base font-bold">{p.title || '(sem título)'}</p>
                  {p.focusKeyword && <p className="truncate text-xs font-medium text-muted-foreground">Palavra-chave: <span className="font-bold text-primary">{p.focusKeyword}</span></p>}
                  <p className="truncate font-mono text-[11px] text-muted-foreground">/artigos/{p.slug}.html · atualizado {fmt(p.updatedAt)}{p.publishedAt ? ` · publicado ${fmt(p.publishedAt)}` : ''}</p>
                </Link>
                <div className="flex shrink-0 items-center gap-2">
                  {p.status === 'published' && (
                    <Button asChild variant="outline" size="sm" className="rounded-lg"><a href={postUrl(p.slug)} target="_blank" rel="noopener noreferrer"><ExternalLink /> Ver</a></Button>
                  )}
                  <Button asChild variant="outline" size="sm" className="rounded-lg"><Link href={`/blog/${p.slug}`}><PenSquare /> Editar</Link></Button>
                  <Button variant="ghost" size="icon" aria-label={`Excluir ${p.title}`} onClick={() => onRemove(p)} disabled={busy !== null} className="h-9 w-9 rounded-lg text-red-700 dark:text-red-300 hover:bg-destructive/10 hover:text-red-700 dark:hover:text-red-300">
                    {busy === p.slug ? <Loader2 className="animate-spin" /> : <Trash2 />}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
    </>
  );
}
