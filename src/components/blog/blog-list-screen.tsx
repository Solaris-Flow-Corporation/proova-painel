'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { notFound } from 'next/navigation';
import { doc } from 'firebase/firestore';
import { useDoc, useFirestore, useUser } from '@/firebase';
import { PainelHeader } from '@/components/painel-header';
import { PageSkeleton } from '@/components/page-skeleton';
import { BlogListView } from '@/components/blog/blog-list-view';
import { toast } from '@/hooks/use-toast';
import { BlogApiError, blogFetch, deployNotice, type DeployState } from '@/lib/blog-client';
import type { PostSummary } from '@/lib/blog-service';

export function BlogListScreen() {
  const db = useFirestore();
  const { user, loading: authLoading } = useUser();
  const userRef = useMemo(() => (db && user ? doc(db, 'users', user.uid) : null), [db, user]);
  const { data: userData } = useDoc(userRef);
  const isAdmin = userData?.isAdmin === true;

  const [posts, setPosts] = useState<PostSummary[] | null>(null);
  const [error, setError] = useState<BlogApiError | null>(null);
  const [deployConfigured, setDeployConfigured] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await blogFetch<{ posts: PostSummary[]; deployConfigured: boolean }>(user, '/api/blog/posts');
      setPosts(r.posts); setDeployConfigured(r.deployConfigured); setError(null);
    } catch (e) { setError(e instanceof BlogApiError ? e : new BlogApiError('Erro inesperado.', 500)); setPosts([]); }
  }, [user]);

  useEffect(() => { if (user && isAdmin) load(); }, [user, isAdmin, load]);

  if (authLoading || (user && !userData)) return <PageSkeleton />;
  if (!isAdmin) notFound();

  const redeploy = async () => {
    setBusy('deploy');
    try {
      const r = await blogFetch<{ deploy: DeployState }>(user, '/api/blog/deploy', { method: 'POST' });
      toast(deployNotice(r.deploy, true));
    } catch (e: any) { toast({ variant: 'destructive', title: 'Erro', description: e.message }); }
    finally { setBusy(null); }
  };

  const remove = async (p: PostSummary) => {
    if (!window.confirm(p.status === 'published' ? `Excluir "${p.title}"? Ele sai do blog e não dá para desfazer.` : `Excluir o rascunho "${p.title}"? Não dá para desfazer.`)) return;
    setBusy(p.slug);
    try {
      const r = await blogFetch<{ deploy: DeployState }>(user, `/api/blog/posts/${encodeURIComponent(p.slug)}`, { method: 'DELETE' });
      toast({ title: 'Artigo excluído', description: r.deploy === 'triggered' ? 'A página sai do blog em cerca de 1 a 2 minutos.' : r.deploy === 'skipped' ? 'Era um rascunho, o blog não muda.' : deployNotice(r.deploy, false).description, variant: r.deploy === 'failed' || r.deploy === 'not_configured' ? 'destructive' : undefined });
      await load();
    } catch (e: any) { toast({ variant: 'destructive', title: 'Não foi possível excluir', description: e.message }); }
    finally { setBusy(null); }
  };

  return (
    <div className="min-h-screen bg-muted/30 font-body text-foreground flex flex-col">
      <PainelHeader />
      <main className="container mx-auto flex-1 max-w-6xl space-y-6 p-4 pt-10 md:p-6">
        <BlogListView posts={posts} error={error} deployConfigured={deployConfigured} busy={busy} onRedeploy={redeploy} onRemove={remove} />
      </main>
    </div>
  );
}
