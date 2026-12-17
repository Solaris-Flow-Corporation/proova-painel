import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { normalizeKeywords, validatePost, type PostInput, type PostStatus } from '@/lib/blog-posts';

/** Erro esperado (validação, conflito, não encontrado): a API devolve a mensagem e o status. */
export class BlogHttpError extends Error {
  constructor(public status: number, message: string, public details?: string[]) { super(message); }
}

export type PostSummary = {
  slug: string; title: string; status: PostStatus; template: string; category: string; focusKeyword: string;
  updatedAt: number | null; publishedAt: number | null;
};
export type PostFull = PostSummary & { description: string; contentMarkdown: string; secondaryKeywords: string[] };

const COL = 'posts';
const millis = (v: any): number | null => (v && typeof v.toMillis === 'function' ? v.toMillis() : null);

function toSummary(slug: string, d: Record<string, any>): PostSummary {
  return {
    slug,
    title: String(d.title || ''),
    status: d.status === 'published' ? 'published' : 'draft',
    template: String(d.template || ''),
    category: String(d.category || ''),
    focusKeyword: String(d.focusKeyword || ''),
    updatedAt: millis(d.updatedAt) ?? millis(d.createdAt),
    publishedAt: millis(d.publishedAt),
  };
}

export async function listPosts(db: Firestore): Promise<PostSummary[]> {
  const snap = await db.collection(COL).limit(500).get();
  return snap.docs
    .map((doc) => toSummary(doc.id, doc.data()))
    .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
}

export async function getPost(db: Firestore, slug: string): Promise<PostFull> {
  const snap = await db.collection(COL).doc(slug).get();
  if (!snap.exists) throw new BlogHttpError(404, 'Artigo não encontrado.');
  const d = snap.data() as Record<string, any>;
  return {
    ...toSummary(snap.id, d),
    description: String(d.description || ''),
    contentMarkdown: String(d.contentMarkdown || ''),
    secondaryKeywords: normalizeKeywords(d.focusKeyword, d.secondaryKeywords).secondaryKeywords,
  };
}

/**
 * Cria ou atualiza um artigo. `affectsSite` diz se o site público muda (está publicado agora ou estava antes),
 * para a API saber se precisa pedir um novo deploy do blog.
 * Contrato dos campos: README do repositório blog-Proova-AI (coleção `posts`).
 */
export async function savePost(db: Firestore, input: PostInput, mode: 'create' | 'update'): Promise<{ post: PostSummary; affectsSite: boolean }> {
  const errors = validatePost(input);
  if (errors.length) throw new BlogHttpError(400, errors[0], errors);

  const ref = db.collection(COL).doc(input.slug);
  const existing = await ref.get();
  if (mode === 'create' && existing.exists) throw new BlogHttpError(409, 'Já existe um artigo com esse endereço. Escolha outro ou edite o existente.');
  if (mode === 'update' && !existing.exists) throw new BlogHttpError(404, 'Artigo não encontrado.');

  const prev = (existing.data() || {}) as Record<string, any>;
  const wasPublished = prev.status === 'published';
  const status: PostStatus = input.publish ? 'published' : 'draft';

  const data: Record<string, any> = {
    title: input.title,
    description: input.description,
    category: input.category,
    template: input.template,
    contentMarkdown: input.contentMarkdown,
    // Sempre gravados (mesmo vazios) para que apagar a palavra-chave no editor também apague no banco.
    focusKeyword: input.focusKeyword,
    secondaryKeywords: input.secondaryKeywords,
    status,
    updatedAt: FieldValue.serverTimestamp(),
  };
  // A data de publicação nasce na primeira publicação e se mantém (despublicar e republicar não muda a data).
  if (input.publish && !prev.publishedAt) data.publishedAt = FieldValue.serverTimestamp();
  if (mode === 'create') data.createdAt = FieldValue.serverTimestamp();

  await ref.set(data, { merge: true });
  const saved = await ref.get();
  return { post: toSummary(input.slug, saved.data() as Record<string, any>), affectsSite: input.publish || wasPublished };
}

export async function deletePost(db: Firestore, slug: string): Promise<{ affectsSite: boolean }> {
  const ref = db.collection(COL).doc(slug);
  const snap = await ref.get();
  if (!snap.exists) throw new BlogHttpError(404, 'Artigo não encontrado.');
  const wasPublished = snap.data()?.status === 'published';
  await ref.delete();
  return { affectsSite: wasPublished };
}
