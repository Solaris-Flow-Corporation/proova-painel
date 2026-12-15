import { getApps, initializeApp, cert, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getAuth, type Auth } from 'firebase-admin/auth';

/**
 * Lê a chave da conta de serviço da variável FIREBASE_SERVICE_ACCOUNT
 * (JSON puro ou em base64). Nunca vai para o código nem para o GitHub.
 */
export function parseServiceAccount(raw: string | undefined) {
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT não configurado.');
  const text = raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
  const sa = JSON.parse(text);
  if (!sa.project_id || !sa.client_email || !sa.private_key) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT inválido (faltam campos).');
  }
  return { projectId: sa.project_id, clientEmail: sa.client_email, privateKey: String(sa.private_key).replace(/\\n/g, '\n') };
}

/**
 * Sempre o app PADRÃO ("[DEFAULT]") do projeto principal. Não usar getApps()[0]: existe um segundo app
 * (o do blog, em blog-admin.ts) e, se ele fosse inicializado primeiro, estas funções passariam a falar
 * com o projeto do blog por engano.
 */
function adminApp(): App {
  return getApps().find((a) => a.name === '[DEFAULT]') ?? initializeApp({ credential: cert(parseServiceAccount(process.env.FIREBASE_SERVICE_ACCOUNT)) });
}

/** Firestore com privilégio de servidor (ignora as regras). Só usar em rotas de API/server actions. */
export function adminDb(): Firestore {
  return getFirestore(adminApp());
}

/** Verificação de login (ID token) feita no servidor. */
export function adminAuth(): Auth {
  return getAuth(adminApp());
}
