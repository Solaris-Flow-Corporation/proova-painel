import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { isValidDeployHook, triggerBlogDeploy } from '../blog-deploy';

const HOOK = 'https://api.vercel.com/v1/integrations/deploy/prj_abc/hookid';
afterEach(() => { delete process.env.BLOG_DEPLOY_HOOK_URL; });

test('só aceita Deploy Hook https da Vercel', () => {
  assert.equal(isValidDeployHook(HOOK), true);
  for (const bad of [undefined, '', 'http://api.vercel.com/v1/integrations/deploy/x', 'https://evil.com/v1/integrations/deploy/x',
    'https://api.vercel.com.evil.com/v1/integrations/deploy/x', 'https://api.vercel.com/v2/outra-coisa', 'não é url', 'file:///etc/passwd']) {
    assert.equal(isValidDeployHook(bad as any), false, String(bad));
  }
});

test('sem variável: not_configured (e não chama a rede)', async () => {
  let called = false;
  assert.equal(await triggerBlogDeploy((async () => { called = true; return new Response(); }) as any), 'not_configured');
  assert.equal(called, false);
});

test('URL fora do padrão: failed, sem fazer requisição (protege contra SSRF)', async () => {
  process.env.BLOG_DEPLOY_HOOK_URL = 'http://169.254.169.254/latest/meta-data';
  let called = false;
  assert.equal(await triggerBlogDeploy((async () => { called = true; return new Response(); }) as any), 'failed');
  assert.equal(called, false);
});

test('POST no hook: triggered / failed (status ruim) / failed (erro de rede)', async () => {
  process.env.BLOG_DEPLOY_HOOK_URL = HOOK;
  let seen: any;
  assert.equal(await triggerBlogDeploy((async (u: any, init: any) => { seen = { u, m: init.method }; return new Response('{}', { status: 201 }); }) as any), 'triggered');
  assert.deepEqual(seen, { u: HOOK, m: 'POST' });
  assert.equal(await triggerBlogDeploy((async () => new Response('x', { status: 500 })) as any), 'failed');
  assert.equal(await triggerBlogDeploy((async () => { throw new Error('rede'); }) as any), 'failed');
});
