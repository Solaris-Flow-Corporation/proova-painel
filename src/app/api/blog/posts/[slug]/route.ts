import { NextResponse } from 'next/server';
import { blogDb } from '@/lib/blog-admin';
import { requireAdmin } from '@/lib/require-admin';
import { deletePost, getPost, savePost } from '@/lib/blog-service';
import { parsePostInput } from '@/lib/blog-posts';
import { triggerBlogDeploy } from '@/lib/blog-deploy';
import { blogErrorResponse } from '@/lib/blog-api';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ slug: string }> };

export async function GET(req: Request, { params }: Ctx) {
  const who = await requireAdmin(req);
  if (who instanceof NextResponse) return who;
  try {
    const { slug } = await params;
    return NextResponse.json({ post: await getPost(blogDb(), slug) });
  } catch (e) { return blogErrorResponse(e); }
}

/** Atualiza. O endereço (slug) vem da URL e não muda: ele é o ID do documento e o endereço público. */
export async function PUT(req: Request, { params }: Ctx) {
  const who = await requireAdmin(req);
  if (who instanceof NextResponse) return who;
  try {
    const { slug } = await params;
    const input = { ...parsePostInput(await req.json().catch(() => null)), slug };
    const { post, affectsSite } = await savePost(blogDb(), input, 'update');
    return NextResponse.json({ post, deploy: affectsSite ? await triggerBlogDeploy() : 'skipped' });
  } catch (e) { return blogErrorResponse(e); }
}

export async function DELETE(req: Request, { params }: Ctx) {
  const who = await requireAdmin(req);
  if (who instanceof NextResponse) return who;
  try {
    const { slug } = await params;
    const { affectsSite } = await deletePost(blogDb(), slug);
    return NextResponse.json({ ok: true, deploy: affectsSite ? await triggerBlogDeploy() : 'skipped' });
  } catch (e) { return blogErrorResponse(e); }
}
