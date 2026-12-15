import { NextResponse } from 'next/server';
import { blogDb } from '@/lib/blog-admin';
import { requireAdmin } from '@/lib/require-admin';
import { listPosts, savePost } from '@/lib/blog-service';
import { parsePostInput } from '@/lib/blog-posts';
import { triggerBlogDeploy } from '@/lib/blog-deploy';
import { blogErrorResponse } from '@/lib/blog-api';

export const runtime = 'nodejs';

/** Lista todos os artigos (rascunhos e publicados) do banco do blog. */
export async function GET(req: Request) {
  const who = await requireAdmin(req);
  if (who instanceof NextResponse) return who;
  try {
    return NextResponse.json({ posts: await listPosts(blogDb()), deployConfigured: !!process.env.BLOG_DEPLOY_HOOK_URL });
  } catch (e) { return blogErrorResponse(e); }
}

/** Cria um artigo (rascunho, ou já publicado se publish = true). */
export async function POST(req: Request) {
  const who = await requireAdmin(req);
  if (who instanceof NextResponse) return who;
  try {
    const input = parsePostInput(await req.json().catch(() => null));
    const { post, affectsSite } = await savePost(blogDb(), input, 'create');
    return NextResponse.json({ post, deploy: affectsSite ? await triggerBlogDeploy() : 'skipped' }, { status: 201 });
  } catch (e) { return blogErrorResponse(e); }
}
