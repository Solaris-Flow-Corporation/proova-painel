import Image from 'next/image';
import { PainelHeader } from '@/components/painel-header';

/** Moldura comum das páginas do painel: cabeçalho, título da seção, conteúdo e rodapé. */
export function PainelShell({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-muted/30 font-body text-foreground overflow-x-hidden flex flex-col">
      <PainelHeader sticky={false} />

      <main className="container mx-auto p-4 md:p-6 space-y-6 flex-1 max-w-7xl overflow-x-hidden pt-24 md:pt-32">
        <div className="space-y-1">
          <h1 className="text-xl md:text-2xl font-black uppercase tracking-tight">{title}</h1>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
        {children}
      </main>

      <footer className="py-12 md:py-20 border-t flex flex-col items-center gap-10 mt-auto bg-background/50">
        <div className="flex items-center gap-2 relative w-[200px] h-[65px] md:w-[320px] md:h-[105px]">
          <Image src="/logo-proova-white-mode.gif" alt="Logo Footer" fill className="dark:hidden object-contain" unoptimized />
          <Image src="/logo-proova-dark-mode.gif" alt="Logo Footer" fill className="hidden dark:block object-contain" unoptimized />
        </div>
        <div className="container px-4 text-center">
          <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-black">© 2026 Proova - Gestão Segura</p>
        </div>
      </footer>
    </div>
  );
}
