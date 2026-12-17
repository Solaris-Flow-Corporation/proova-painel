'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { collection, limit, query, where } from 'firebase/firestore';
import { BadgeCheck, CreditCard, Headphones, LayoutDashboard, LogOut, Megaphone, MessageCircle, PenSquare, RotateCcw, TrendingUp, Users, type LucideIcon } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ThemeToggle } from '@/components/theme-toggle';
import { useAuth, useCollection, useFirestore, useUser } from '@/firebase';
import { logoutPanel } from '@/lib/session-client';
import { cn } from '@/lib/utils';

type Item = { label: string; icon: LucideIcon; href: string; hash?: string; badge?: number; /** ativo também nas subpáginas (ex.: /blog/novo) */ prefix?: boolean };

/** Cabeçalho do painel com o botão que abre o menu lateral (mesmo estilo do menu do Proova AI). */
export function PainelHeader({ sticky = true }: { sticky?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const auth = useAuth();
  const db = useFirestore();
  const { user } = useUser();
  const [open, setOpen] = useState(false);
  const [hash, setHash] = useState('');
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const read = () => setHash(window.location.hash.replace('#', ''));
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [pathname]);

  // Selo de reembolsos pendentes (só para quem já está logado como admin).
  const refundsQ = useMemo(
    () => (db && user ? query(collection(db, 'refund_requests'), where('status', '==', 'pending'), limit(50)) : null),
    [db, user]
  );
  const { data: pendentes } = useCollection(refundsQ);
  const pendingRefunds = pendentes?.length || 0;

  // Selo de boas-vindas por WhatsApp ainda sem contato.
  const welcomeQ = useMemo(
    () => (db && user ? query(collection(db, 'support_contacts'), where('welcomeStatus', '==', 'pending'), limit(50)) : null),
    [db, user]
  );
  const { data: novos } = useCollection(welcomeQ);
  const pendingWelcome = novos?.length || 0;

  const groups: { title: string; items: Item[] }[] = [
    {
      title: 'Painel',
      items: [
        { label: 'Visão geral', icon: LayoutDashboard, href: '/', hash: '' },
        { label: 'Growth & MRR', icon: TrendingUp, href: '/growth' },
        { label: 'Usuários', icon: Users, href: '/', hash: 'leads' },
      ],
    },
    {
      title: 'Financeiro',
      items: [
        { label: 'Pagamentos', icon: CreditCard, href: '/', hash: 'payments' },
        { label: 'Reembolsos', icon: RotateCcw, href: '/', hash: 'refunds', badge: pendingRefunds },
      ],
    },
    {
      title: 'Atendimento',
      items: [
        { label: 'Fila de suporte', icon: Headphones, href: '/support' },
        { label: 'Boas-vindas (WhatsApp)', icon: MessageCircle, href: '/contatos', badge: pendingWelcome },
        { label: 'Avisos globais', icon: Megaphone, href: '/advanced' },
      ],
    },
    {
      title: 'Conteúdo',
      items: [
        { label: 'Blog', icon: PenSquare, href: '/blog', prefix: true },
      ],
    },
  ];

  const go = (item: Item) => {
    setOpen(false);
    if (item.hash !== undefined && pathname === '/') {
      // Mesma página: troca a aba pelo hash (a tela escuta o hashchange).
      if (item.hash) window.location.hash = item.hash;
      else { history.replaceState(null, '', '/'); window.dispatchEvent(new HashChangeEvent('hashchange')); }
      return;
    }
    router.push(item.hash ? `${item.href}#${item.hash}` : item.href);
  };

  const isActive = (item: Item) => {
    if (item.href !== pathname && !(item.prefix && pathname.startsWith(`${item.href}/`))) return false;
    if (item.hash === undefined) return true;
    if (item.hash === '') return !hash || hash === 'actions';
    return hash === item.hash;
  };

  return (
    <>
      <header className={cn('bg-background border-b h-20 md:h-28 flex items-center px-2 md:px-4 shadow-sm backdrop-blur-md bg-background/95 z-[120]', sticky ? 'sticky top-0' : 'fixed top-0 w-full')}>
        <Link href="/" className="flex items-center group -ml-2 md:-ml-4">
          <div className="relative w-[170px] h-[55px] md:w-[320px] md:h-[105px]">
            <Image src="/logo-proova-white-mode.gif" alt="Proova AI" fill className="object-contain object-left dark:hidden" priority unoptimized />
            <Image src="/logo-proova-dark-mode.gif" alt="Proova AI" fill className="object-contain object-left hidden dark:block" priority unoptimized />
          </div>
        </Link>
        <div className="ml-auto flex items-center gap-2 md:gap-4">
          <Badge variant="secondary" className="hidden sm:flex items-center gap-1.5 h-7 font-black text-[10px] uppercase tracking-widest bg-primary/10 text-primary border-none"><BadgeCheck className="w-3 h-3" /> Admin</Badge>
          <ThemeToggle />
          <button
            ref={toggleRef}
            type="button"
            aria-label={open ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={open}
            onPointerDown={(e) => { e.preventDefault(); setOpen((o) => !o); }}
            className="relative z-[150] flex h-10 w-10 items-center justify-center rounded-xl border border-primary/10 text-primary transition-all hover:bg-primary/5 focus:outline-none"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-5">
              <line x1="4" x2="20" y1="7" y2="7" className={cn('origin-center transition-all', open && 'translate-y-[5px] rotate-45')} />
              <line x1="4" x2="20" y1="12" y2="12" className={cn('origin-center transition-all', open && 'opacity-0')} />
              <line x1="4" x2="20" y1="17" y2="17" className={cn('origin-center transition-all', open && '-translate-y-[5px] -rotate-45')} />
            </svg>
          </button>
        </div>
      </header>

      <Sheet open={open} onOpenChange={setOpen} modal={false}>
        <SheetContent
          side="left"
          className="z-[110] flex h-[100dvh] w-full max-w-[300px] flex-col overflow-hidden border-none bg-surface p-0 shadow-2xl"
          onPointerDownOutside={(e) => { if (toggleRef.current?.contains(e.target as Node)) e.preventDefault(); }}
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Menu do painel</SheetTitle>
            <SheetDescription>Navegue entre as áreas do painel interno do Proova AI.</SheetDescription>
          </SheetHeader>
          <div className="flex flex-1 flex-col overflow-y-auto pt-20 md:pt-28">
            <div className="shrink-0 border-b bg-muted/10 p-5">
              <p className="text-sm font-black uppercase tracking-tight leading-tight">Painel interno</p>
              {user?.email && <p className="mt-1 truncate text-[11px] font-medium text-muted-foreground">{user.email}</p>}
              <span className="mt-2 inline-flex items-center rounded-full border border-primary/30 bg-primary/15 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-primary">Equipe Proova AI</span>
            </div>
            <ScrollArea className="flex-1">
              <div className="space-y-5 px-4 py-5">
                {groups.map((g) => (
                  <div key={g.title}>
                    <p className="mb-1.5 px-3.5 text-[9px] font-black uppercase tracking-[0.28em] text-muted-foreground opacity-70">{g.title}</p>
                    {g.items.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => go(item)}
                        aria-current={isActive(item) ? 'page' : undefined}
                        className={cn(
                          'group relative flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-[11px] font-black uppercase tracking-wider outline-none transition-all hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-primary/30',
                          isActive(item) && 'bg-primary/10 text-primary before:absolute before:bottom-2 before:left-0 before:top-2 before:w-1 before:rounded-full before:bg-primary'
                        )}
                      >
                        <div className="flex items-center gap-4">
                          <item.icon className={cn('h-4 w-4 text-primary group-hover:opacity-100', isActive(item) ? 'opacity-100' : 'opacity-60')} />
                          <span>{item.label}</span>
                        </div>
                        {!!item.badge && item.badge > 0 && <Badge className="h-5 min-w-5 justify-center bg-destructive px-1.5 text-[9px] text-white">{item.badge}</Badge>}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </ScrollArea>
            <div className="shrink-0 border-t p-4">
              <Button variant="ghost" className="h-12 w-full gap-2 rounded-xl text-[9px] font-black uppercase tracking-widest text-destructive hover:bg-destructive/10" onClick={() => logoutPanel(auth)}>
                <LogOut className="h-4 w-4" /> Sair do painel
              </Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
