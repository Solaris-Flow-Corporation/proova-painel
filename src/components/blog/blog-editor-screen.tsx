'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { notFound, useRouter } from 'next/navigation';
import { ArrowLeft, PenSquare } from 'lucide-react';
import { doc } from 'firebase/firestore';
import { useDoc, useFirestore, useUser } from '@/firebase';
import { PainelHeader } from '@/components/painel-header';
import { PageSkeleton } from '@/components/page-skeleton';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/hooks/use-toast';
import { BlogEditorForm, type EditorStatus, type EditorValues } from '@/components/blog/blog-editor-form';
import { BlogApiError, blogFetch, deployNotice, type DeployState } from '@/lib/blog-client';
import { DEFAULT_TEMPLATE_ID } from '@/lib/blog-templates';
import type { PostFull } from '@/lib/blog-service';

const EMPTY: EditorValues = { slug: '', title: '', description: '', category: '', template: DEFAULT_TEMPLATE_ID, contentMarkdown: '', focusKeyword: '', secondaryKeywords: [] };
const toValues = (p: PostFull): EditorValues => ({ slug: p.slug, title: p.title, description: p.description, category: p.category, template: p.template || DEFAULT_TEMPLATE_ID, contentMarkdown: p.contentMarkdown, focusKeyword: p.focusKeyword || '', secondaryKeywords: p.secondaryKeywords || [] });

/** Tela de criar (sem slug) ou editar (com slug) um artigo do blog. */
export function BlogEditorScreen({ slug }: { slug?: string }) {
  const router = useRouter();
  const db = useFirestore();
  const { user, loading: authLoading } = useUser();
  const userRef = useMemo(() => (db && user ? doc(db, 'users', user.uid) : null), [db, user]);
  const { data: userData } = useDoc(userRef);

  const [initial, setInitial] = useState<EditorValues | null>(slug ? null : EMPTY);
  const [status, setStatus] = useState<EditorStatus>(slug ? 'draft' : 'new');
  const [loadError, setLoadError] = useState<string | null>(null);

  const isAdmin = userData?.isAdmin === true;

  useEffect(() => {
    if (!slug || !user || !isAdmin) return;
    let alive = true;
    blogFetch<{ post: PostFull }>(user, `/api/blog/posts/${encodeURIComponent(slug)}`)
      .then(({ post }) => { if (alive) { setInitial(toValues(post)); setStatus(post.status); } })
      .catch((e: BlogApiError) => { if (alive) setLoadError(e.status === 404 ? 'Artigo não encontrado.' : e.message); });
    return () => { alive = false; };
  }, [slug, user, isAdmin]);

  if (authLoading || (user && !userData)) return <PageSkeleton />;
  if (!isAdmin) notFound();

  const onSubmit = async (values: EditorValues, publish: boolean) => {
    const body = JSON.stringify({ ...values, publish });
    const res = slug
      ? await blogFetch<{ post: PostFull; deploy: DeployState }>(user, `/api/blog/posts/${encodeURIComponent(slug)}`, { method: 'PUT', body })
      : await blogFetch<{ post: PostFull; deploy: DeployState }>(user, '/api/blog/posts', { method: 'POST', body });
    toast(deployNotice(res.deploy, res.post.status === 'published'));
    if (!slug) { router.replace(`/blog/${res.post.slug}`); return; }
    setInitial(values);
    setStatus(res.post.status);
  };

  const onDelete = async () => {
    const res = await blogFetch<{ deploy: DeployState }>(user, `/api/blog/posts/${encodeURIComponent(slug!)}`, { method: 'DELETE' });
    toast({ title: 'Artigo excluído', description: res.deploy === 'triggered' ? 'O blog está sendo atualizado e a página some em cerca de 1 a 2 minutos.' : res.deploy === 'skipped' ? 'Era um rascunho, o blog não muda.' : deployNotice(res.deploy, false).description, variant: res.deploy === 'failed' || res.deploy === 'not_configured' ? 'destructive' : undefined });
    router.replace('/blog');
  };

  return (
    <div className="min-h-screen bg-muted/30 font-body text-foreground flex flex-col">
      <PainelHeader />
      <main className="container mx-auto flex-1 max-w-6xl space-y-6 p-4 pt-10 md:p-6">
        <header className="space-y-3">
          <Link href="/blog" className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"><ArrowLeft className="h-3.5 w-3.5" /> Todos os artigos</Link>
          <h1 className="flex items-center gap-3 font-headline text-2xl font-bold tracking-tight md:text-3xl">
            <span className="rounded-xl bg-primary/10 p-2.5 text-primary"><PenSquare className="h-6 w-6" /></span>
            {slug ? 'Editar artigo' : 'Novo artigo'}
          </h1>
        </header>

        {loadError ? (
          <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/10 p-6 text-sm text-red-700 dark:text-red-300">
            <p className="font-bold">{loadError}</p>
            <Link href="/blog" className="mt-2 inline-block font-bold underline">Voltar para a lista</Link>
          </div>
        ) : !initial ? (
          <div className="space-y-4"><Skeleton className="h-64 rounded-[1.5rem]" /><Skeleton className="h-96 rounded-[1.5rem]" /></div>
        ) : (
          <BlogEditorForm key={slug ?? 'novo'} mode={slug ? 'edit' : 'create'} status={status} initial={initial} onSubmit={onSubmit} onDelete={slug ? onDelete : undefined} />
        )}
      </main>
    </div>
  );
}
