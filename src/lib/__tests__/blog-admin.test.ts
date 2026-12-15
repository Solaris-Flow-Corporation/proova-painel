import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { getApps } from 'firebase-admin/app';
import { BLOG_PROJECT_ID, BlogConfigError, blogDb } from '../blog-admin';
import { adminDb } from '../firebase-admin';

const pem = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } }).privateKey;
const sa = (project_id: string) => JSON.stringify({ project_id, client_email: `svc@${project_id}.iam.gserviceaccount.com`, private_key: pem });
const projectOf = (db: any): string => db._settings?.projectId;

test('trava de segurança: sem a variável, chave inválida ou chave de OUTRO projeto são recusadas', () => {
  delete process.env.BLOG_FIREBASE_SERVICE_ACCOUNT;
  assert.throws(() => blogDb(), BlogConfigError);
  process.env.BLOG_FIREBASE_SERVICE_ACCOUNT = '{"nao":"é chave"}';
  assert.throws(() => blogDb(), /inválido/);
  process.env.BLOG_FIREBASE_SERVICE_ACCOUNT = sa('studio-1166590320-ddf7e'); // chave do app principal colada por engano
  assert.throws(() => blogDb(), (e: unknown) => e instanceof BlogConfigError && e.message.includes('studio-1166590320-ddf7e') && e.message.includes(BLOG_PROJECT_ID));
  assert.equal(getApps().length, 0, 'nenhum app foi criado com a chave errada');
});

test('o app do blog nunca vira o app principal, mesmo se for inicializado primeiro', () => {
  process.env.BLOG_FIREBASE_SERVICE_ACCOUNT = Buffer.from(sa(BLOG_PROJECT_ID)).toString('base64'); // base64 também vale
  process.env.FIREBASE_SERVICE_ACCOUNT = sa('studio-1166590320-ddf7e');
  const blog = blogDb();                  // o blog inicia PRIMEIRO (era o cenário que quebrava com getApps()[0])
  const main = adminDb();
  assert.equal(projectOf(blog), BLOG_PROJECT_ID);
  assert.equal(projectOf(main), 'studio-1166590320-ddf7e');
  assert.deepEqual(getApps().map((a) => a.name).sort(), ['[DEFAULT]', 'blog']);
  assert.equal(projectOf(blogDb()), BLOG_PROJECT_ID, 'chamadas seguintes reutilizam o mesmo app');
  assert.equal(projectOf(adminDb()), 'studio-1166590320-ddf7e');
});
