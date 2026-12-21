'use client';

import { useSyncExternalStore } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';
import { installPanel, subscribeInstall } from '@/lib/pwa-install';

export function InstallPanelButton() {
  const available = useSyncExternalStore(subscribeInstall, () => !!window.panelInstallPrompt, () => false);
  if (!available) return null;

  return (
    <Button
      type="button"
      className="mb-2 h-11 w-full gap-2 rounded-xl text-xs font-bold"
      onClick={() => installPanel().catch(() => toast({
        variant: 'destructive',
        title: 'Não foi possível abrir a instalação',
        description: 'Tente instalar pelo menu do navegador.',
      }))}
    >
      <Download className="h-4 w-4" aria-hidden="true" />
      Instalar painel
    </Button>
  );
}
