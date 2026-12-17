import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/require-admin';
import { triggerBlogDeploy } from '@/lib/blog-deploy';

export const runtime = 'nodejs';

/** Pede um novo deploy do blog sem mudar nenhum artigo (ex.: se o deploy anterior falhou). */
export async function POST(req: Request) {
  const who = await requireAdmin(req);
  if (who instanceof NextResponse) return who;
  return NextResponse.json({ deploy: await triggerBlogDeploy() });
}
