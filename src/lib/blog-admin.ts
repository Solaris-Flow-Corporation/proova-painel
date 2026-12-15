import { getApps, initializeApp, cert, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { parseServiceAccount } from '@/lib/firebase-admin';

/**
 * Banco do BLOG: é OUTRO projeto do Firebase (separado do app/painel). Fica num app nomeado ("blog"),
 * então nunca se mistura com o app padrão de firebase-admin.ts.
 * Variável de ambiente: BLOG_FIREBASE_SERVICE_ACCOUNT (JSON puro ou base64), chave do projeto do blog.
 */
export const BLOG_PROJECT_ID = process.env.BLOG_FIREBASE_PROJECT_ID || 'studio-8475530700-29045';
const APP_NAME = 'blog';

/** Erro de configuração (falta variável, chave do projeto errado). A API devolve a mensagem, é segura. */
export class BlogConfigError extends Error {}

function blogApp(): App {
  const existing = getApps().find((a) => a.name === APP_NAME);
  if (existing) return existing;
  const raw = process.env.BLOG_FIREBASE_SERVICE_ACCOUNT;
  if (!raw) throw new BlogConfigError('BLOG_FIREBASE_SERVICE_ACCOUNT não configurado.');
  let sa;
  try { sa = parseServiceAccount(raw); } catch { throw new BlogConfigError('BLOG_FIREBASE_SERVICE_ACCOUNT inválido (precisa ser o JSON da chave, puro ou em base64).'); }
  // Trava de segurança: se colarem a chave do app principal aqui, os artigos iriam para o banco errado.
  if (sa.projectId !== BLOG_PROJECT_ID) {
    throw new BlogConfigError(`A chave em BLOG_FIREBASE_SERVICE_ACCOUNT é do projeto "${sa.projectId}", mas o blog usa "${BLOG_PROJECT_ID}".`);
  }
  return initializeApp({ credential: cert(sa) }, APP_NAME);
}

/** Firestore do blog com privilégio de servidor (ignora as regras). Só em rotas de API. */
export function blogDb(): Firestore {
  return getFirestore(blogApp());
}
