import { listenForInstall } from './lib/pwa-install';

// O evento pode chegar antes da hidratação e da abertura do menu lateral.
listenForInstall();
