type InstallPrompt = Event & { prompt(): Promise<unknown> };

declare global {
  interface Window {
    panelInstallPrompt?: InstallPrompt;
  }
}

const changed = 'panel-install-change';

function update(prompt?: InstallPrompt) {
  window.panelInstallPrompt = prompt;
  window.dispatchEvent(new Event(changed));
}

export function listenForInstall() {
  const standalone = window.matchMedia('(display-mode: standalone)');
  const installed = () => standalone.matches || (navigator as Navigator & { standalone?: boolean }).standalone;

  window.addEventListener('beforeinstallprompt', event => {
    const prompt = event as InstallPrompt;
    if (installed() || typeof prompt.prompt !== 'function') return;
    event.preventDefault();
    update(prompt);
  });
  window.addEventListener('appinstalled', () => update());
  standalone.addEventListener?.('change', () => {
    if (installed()) update();
  });
}

export function subscribeInstall(notify: () => void) {
  window.addEventListener(changed, notify);
  return () => window.removeEventListener(changed, notify);
}

export async function installPanel() {
  const prompt = window.panelInstallPrompt;
  if (!prompt) return;
  // O navegador aceita apenas uma chamada por evento, mesmo se a pessoa cancelar.
  update();
  await prompt.prompt();
}
