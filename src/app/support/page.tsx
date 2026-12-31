'use client';

import { activeTickets } from '@/lib/support-ticket';

import { notFound } from 'next/navigation';
import { useState, useMemo } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { 
  Shield, ArrowLeft, Loader2, Headphones, User, Clock, 
  Trash2, CheckCircle2, Ticket, ExternalLink, BadgeCheck,
  Search, Filter, MessageSquare
} from 'lucide-react';
import { useFirestore, useUser, useCollection, useDoc } from '@/firebase';
import { collection, query, doc, deleteDoc, orderBy, updateDoc, writeBatch, serverTimestamp } from 'firebase/firestore';
import { toast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { PainelHeader } from '@/components/painel-header';
import { PageSkeleton } from '@/components/page-skeleton';
import { AdminNotifyCard } from '@/components/admin-notify-card';
import { closeSupportTicket } from '@/lib/support-close';

export default function AdminSupportPage() {
  const db = useFirestore();
  const router = useRouter();
  const { user, loading: authLoading } = useUser();
  
  const userDocRef = useMemo(() => (db && user ? doc(db, 'users', user.uid) : null), [db, user]);
  const { data: userData, loading: userDataLoading } = useDoc(userDocRef);

  const [searchTerm, setSearchTerm] = useState('');
  const [closingId, setClosingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const handleClose = async (e: React.MouseEvent, userId: string, ticketId: string) => {
    e.stopPropagation();
    if (!db) return;
    if (confirmId !== ticketId) { setConfirmId(ticketId); setTimeout(() => setConfirmId((c) => (c === ticketId ? null : c)), 4000); return; }
    setClosingId(userId);
    try { await closeSupportTicket(db, userId, ticketId); toast({ title: 'Atendimento concluído' }); }
    catch { toast({ variant: 'destructive', title: 'Erro ao concluir' }); }
    finally { setClosingId(null); setConfirmId(null); }
  };

  const ticketsQuery = useMemo(() => {
    if (!db || !user || !userData?.isAdmin) return null;
    return query(collection(db, 'support_tickets'), orderBy('createdAt', 'desc'));
  }, [db, user, userData]);

  const { data: ticketsList, loading: ticketsLoading } = useCollection(ticketsQuery);

  const filteredTickets = useMemo(() => {
    if (!ticketsList) return [];
    const open = activeTickets(ticketsList as any[]);
    if (!searchTerm.trim()) return open;
    const term = searchTerm.toLowerCase();
    return open.filter((t: any) =>
      t.userName?.toLowerCase().includes(term) || 
      t.userId?.toLowerCase().includes(term)
    );
  }, [ticketsList, searchTerm]);

  if (authLoading || (user && !userData)) {
    return <PageSkeleton />;
  }

  if (!userData?.isAdmin) notFound();

  return (
    <div className="min-h-screen bg-muted/30 font-body text-foreground flex flex-col">
      <PainelHeader />

      <main className="container mx-auto p-4 md:p-6 space-y-8 flex-1 max-w-6xl pt-10">
        <div className="flex flex-col gap-6">

          <header className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1">
              <h1 className="text-2xl md:text-3xl font-bold font-headline tracking-tight flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
                  <Headphones className="w-6 h-6" />
                </div>
                Fila de atendimento
              </h1>
              <p className="text-muted-foreground text-sm font-medium">Gerencie tickets ativos e preste suporte estratégico em tempo real.</p>
            </div>

            <div className="relative w-full md:w-80 group">
               <Search className="absolute left-3 top-3 w-4 h-4 text-muted-foreground/50 group-focus-within:text-primary transition-colors" />
               <Input 
                 placeholder="Buscar por nome ou ID..." 
                 value={searchTerm} 
                 onChange={(e) => setSearchTerm(e.target.value)} 
                 className="h-10 pl-10 rounded-xl bg-background border-primary/10 focus:ring-primary/20 text-xs"
               />
            </div>
          </header>

          {user && <AdminNotifyCard uid={user.uid} email={user.email} name={userData?.name} />}

          {ticketsLoading ? (
            <div className="flex flex-col items-center justify-center py-24 space-y-4">
              <Loader2 className="animate-spin h-10 w-10 text-primary/30" />
              <p className="text-[10px] font-black uppercase tracking-widest opacity-40">Acessando Banco de Dados...</p>
            </div>
          ) : filteredTickets.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 border-2 border-dashed rounded-[2.5rem] opacity-30 bg-muted/20">
               <Ticket className="w-12 h-12 mb-4" />
               <p className="text-xs font-bold uppercase tracking-widest">Nenhum ticket pendente no momento</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredTickets.map((ticket: any) => (
                <Card 
                  key={ticket.id} 
                  className={cn(
                    "rounded-[2rem] border-none shadow-sm hover:shadow-xl transition-all cursor-pointer group active:scale-[0.98] relative overflow-hidden",
                    ticket.isSupportInChat && "bg-green-500/5 ring-1 ring-green-500/20"
                  )}
                  onClick={() => router.push(`/support/${ticket.userId}`)}
                >
                  <CardContent className="p-6 space-y-6">
                    <div className="flex items-start justify-between">
                       <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-white transition-all">
                             <User className="w-5 h-5" />
                          </div>
                          <div>
                             <p className="text-sm font-black uppercase tracking-tight truncate max-w-[150px]">{ticket.userName}</p>
                             <div className="flex items-center gap-1.5">
                                <Badge variant="secondary" className="text-[8px] font-black uppercase h-4 px-1 text-primary">{ticket.membershipStatus}</Badge>
                                {ticket.isSupportInChat && <span className="text-[7px] font-black uppercase text-green-600 animate-pulse">Consultor Online</span>}
                             </div>
                          </div>
                       </div>
                       <div className="flex flex-col items-end">
                          <div className={cn("h-2 w-2 rounded-full", ticket.isSupportInChat ? "bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]" : "bg-red-500")} />
                       </div>
                    </div>

                    <div className="space-y-1 opacity-60">
                       <div className="flex items-center gap-2 text-[9px] font-black uppercase tracking-widest">
                          <Clock className="w-3 h-3" />
                          <span>Aberto em {ticket.createdAt?.toDate?.().toLocaleString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                       </div>
                       <div className="flex items-center gap-2 text-[9px] font-black uppercase tracking-widest">
                          <Ticket className="w-3 h-3" />
                          <span className="truncate">ID: {ticket.id}</span>
                       </div>
                    </div>

                    <div className="flex gap-2">
                      <Button className="flex-1 h-11 rounded-xl font-black uppercase tracking-widest text-[9px] gap-2 bg-foreground text-background hover:opacity-90">
                         <MessageSquare className="w-3.5 h-3.5" /> Assumir Chat
                      </Button>
                      <Button type="button" variant="outline" disabled={closingId === ticket.userId} onClick={(e) => handleClose(e, ticket.userId, ticket.id)}
                        className={cn('h-11 rounded-xl font-black uppercase tracking-widest text-[9px] gap-1.5', confirmId === ticket.id ? 'bg-green-600 text-white border-green-600 hover:bg-green-700 hover:text-white' : 'text-green-700 border-green-600/30 hover:bg-green-600/10')}>
                        {closingId === ticket.userId ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                        {confirmId === ticket.id ? 'Confirmar?' : 'Concluir'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>

      <footer className="py-12 border-t mt-auto text-center flex flex-col items-center gap-6">
        <div className="flex items-center gap-2 relative w-[180px] h-[60px]">
          <Image src="/logo-proova-white-mode.gif" alt="Logo Gray" fill className="object-contain dark:hidden opacity-30 grayscale" priority unoptimized />
          <Image src="/logo-proova-dark-mode.gif" alt="Logo Gray" fill className="object-contain hidden dark:block opacity-30 grayscale" priority unoptimized />
        </div>
        <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-black opacity-50">© 2026 Proova - Suporte Operacional</p>
      </footer>
    </div>
  );
}
