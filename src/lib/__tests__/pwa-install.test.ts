import test from 'node:test';
import assert from 'node:assert/strict';
import { installPanel, listenForInstall, subscribeInstall } from '../pwa-install';

test('instalação depende de uma oferta do navegador e cada oferta só funciona uma vez', async t => {
  const mode = Object.assign(new EventTarget(), { matches: false });
  const browser = Object.assign(new EventTarget(), { matchMedia: () => mode });
  Object.defineProperty(globalThis, 'window', { value: browser, configurable: true });
  t.after(() => { Reflect.deleteProperty(globalThis, 'window'); });

  let calls = 0;
  const offer = () => window.dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: async () => { calls++; },
  }));
  listenForInstall();
  await installPanel();
  assert.equal(calls, 0);

  // O menu pode ser aberto depois da oferta.
  assert.equal(offer(), false);
  assert.ok(window.panelInstallPrompt);
  const changes: boolean[] = [];
  const unsubscribe = subscribeInstall(() => changes.push(!!window.panelInstallPrompt));
  await Promise.all([installPanel(), installPanel()]);
  assert.equal(calls, 1);

  offer();
  window.dispatchEvent(new Event('appinstalled'));
  assert.deepEqual(changes, [false, true, false]);
  unsubscribe();

  offer();
  mode.matches = true;
  mode.dispatchEvent(new Event('change'));
  assert.equal(offer(), true);
  await installPanel();
  assert.equal(calls, 1);
  assert.equal(window.panelInstallPrompt, undefined);
});
