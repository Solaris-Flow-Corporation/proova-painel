'use client';

import { notFound } from 'next/navigation';
import { useState, useMemo, useEffect } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { 
  Shield, LogOut, Users, UserCheck, Lock, Mail, User, 
  BadgeCheck, Loader2, Building2, Eye, EyeOff, Sun, Moon, 
  TrendingUp, CreditCard, AlertCircle, Copy, Hash, Calendar,
  BarChart3, MousePointer2, ExternalLink, Gem, ArrowLeft,
  Settings, Handshake, Save, CheckCircle2, CircleDashed, Rocket,
  MousePointer, Headphones, Ticket, ChevronRight, Megaphone
} from 'lucide-react';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu';
import { 
  Sheet, 
  SheetContent, 
  SheetHeader, 
  SheetTitle, 
  SheetDescription 
} from '@/components/ui/sheet';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { useAuth, useFirestore, useUser, useCollection, useDoc } from '@/firebase';
import { logoutPanel } from '@/lib/session-client';
import { SITE_URL } from '@/lib/site';
import { collection, query, doc, serverTimestamp, where, orderBy, limit, updateDoc } from 'firebase/firestore';
import { toast } from '@/hooks/use-toast';
import { Badge } from '@/components/ui/badge';
import { useTheme } from 'next-themes';
import { useRouter } from 'next/navigation';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from '@/lib/utils';
import { Separator } from '@/components/ui/separator';
import Link from 'next/link';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ThemeToggle } from '@/components/theme-toggle';
import { PageSkeleton } from '@/components/page-skeleton';

export default function AdminPage() {
  const auth = useAuth();
  const db = useFirestore();
  const router = useRouter();
  const { user, loading: authLoading } = useUser();
  const { theme, setTheme } = useTheme();
  
  const userDocRef = useMemo(() => (db && user ? doc(db, 'users', user.uid) : null), [db, user]);
  const { data: userData, loading: userDataLoading } = useDoc(userDocRef);
  
  const [isAdminVerified, setIsAdminVerified] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [isDetailOpen, setIsUserDetailOpen] = useState(false);
  const [newPlanStatus, setNewPlanStatus] = useState<string>('');
  const [isUpdatingPlan, setIsUpdatingPlan] = useState(false);

  useEffect(() => {
    if (userData?.isAdmin === true) {
      const timer = setTimeout(() => setIsAdminVerified(true), 500);
      return () => clearTimeout(timer);
    } else {
      setIsAdminVerified(false);
    }
  }, [userData]);

  const leadsQuery = useMemo(() => {
    if (!db || !user || !isAdminVerified) return null;
    return query(
      collection(db, 'users'), 
      where('isAdmin', '==', false)
    );
  }, [db, user, isAdminVerified]);

  const { data: leadsList, loading: leadsLoading } = useCollection(leadsQuery);

  const paymentEventsQuery = useMemo(() => {
    if (!db || !user || !isAdminVerified) return null;
    return query(
      collection(db, 'payment_events'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
  }, [db, user, isAdminVerified]);

  const { data: paymentEvents, loading: eventsLoading } = useCollection(paymentEventsQuery);

  const refundsQuery = useMemo(() => {
    if (!db || !user || !isAdminVerified) return null;
    return query(collection(db, 'refund_requests'), orderBy('createdAt', 'desc'), limit(50));
  }, [db, user, isAdminVerified]);
  const { data: refundRequests } = useCollection(refundsQuery);
  const pendingRefunds = (refundRequests || []).filter((r: any) => r.status === 'pending').length;

  const resolveRefund = async (id: string) => {
    if (!db) return;
    await updateDoc(doc(db, 'refund_requests', id), { status: 'resolved', resolvedAt: serverTimestamp() });
  };

  const ticketsQuery = useMemo(() => {
    if (!db || !isAdminVerified) return null;
    return collection(db, 'support_tickets');
  }, [db, isAdminVerified]);
  const { data: ticketsList } = useCollection(ticketsQuery);

  const setupMetrics = useMemo(() => {
    if (!leadsList) return { completed: 0, percentage: 0 };
    
    const completedCount = leadsList.filter((usr: any) => {
      const isLocationDone = !!usr.city;
      const isTestimonialDone = (usr.testimonialsCount || 0) > 0;
      const isDigital = usr.businessType === 'agencia' || usr.businessType === 'servicos_digitais';
      const isGoogleDone = isDigital ? true : !!usr.googleMapsUrl;
      
      return isLocationDone && isTestimonialDone && isGoogleDone;
    }).length;

    const percentage = leadsList.length > 0 ? Math.round((completedCount / leadsList.length) * 100) : 0;
    
    return { completed: completedCount, percentage };
  }, [leadsList]);

  const sortedLeads = useMemo(() => {
    if (!leadsList) return [];
    return [...leadsList].sort((a: any, b: any) => {
      const dateA = a.createdAt?.toDate?.() || new Date(0);
      const dateB = b.createdAt?.toDate?.() || new Date(0);
      return dateB.getTime() - dateA.getTime();
    });
  }, [leadsList]);

  const handleOpenUserDetail = (uid: string) => {
    const matchedUser = leadsList?.find((u: any) => u.id === uid);
    if (matchedUser) {
      setSelectedUser(matchedUser);
      setNewPlanStatus(matchedUser.membershipStatus || 'base');
      setIsUserDetailOpen(true);
    }
  };

  const handleUpdatePlan = async () => {
    if (!db || !selectedUser || !newPlanStatus || isUpdatingPlan) return;
    
    setIsUpdatingPlan(true);
    try {
      const userRef = doc(db, 'users', selectedUser.id);
      await updateDoc(userRef, {
        membershipStatus: newPlanStatus
      });
      toast({
        title: "Plano Atualizado",
        description: `O status do usuário foi alterado para ${newPlanStatus.toUpperCase()}.`
      });
      setSelectedUser({ ...selectedUser, membershipStatus: newPlanStatus });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Erro ao Atualizar", description: err.message });
    } finally {
      setIsUpdatingPlan(false);
    }
  };

  if (authLoading || (user && !userData)) {
    return <PageSkeleton />;
  }

  if (!user || (userData && !userData.isAdmin)) notFound();

  return (
    <div className="min-h-screen bg-muted/30 font-body text-foreground overflow-x-hidden flex flex-col">
      <header className="bg-background border-b h-20 md:h-28 flex items-center px-2 md:px-4 fixed top-0 w-full z-40 shadow-sm backdrop-blur-md bg-background/95">
        <div className="flex items-center">
          <Link href="/" className="flex items-center group -ml-2 md:-ml-4">
            <div className="relative w-[200px] h-[65px] md:w-[320px] md:h-[105px]">
              <Image src="/logo-proova-white-mode.gif" alt="Logo" fill className="object-contain object-left dark:hidden" priority unoptimized />
              <Image src="/logo-proova-dark-mode.gif" alt="Logo" fill className="object-contain object-left hidden dark:block" priority unoptimized />
            </div>
          </Link>
        </div>
        <div className="ml-auto flex items-center gap-2 md:gap-4">
          <Badge variant="secondary" className="hidden sm:flex items-center gap-1.5 h-7"><BadgeCheck className="w-3 h-3" /> Admin</Badge>
          <ThemeToggle />
          <Button variant="ghost" size="icon" onClick={() => logoutPanel(auth)}><LogOut className="w-5 h-5 text-destructive" /></Button>
        </div>
      </header>

      <main className="container mx-auto p-4 md:p-6 space-y-8 flex-1 max-w-7xl overflow-x-hidden pt-24 md:pt-32">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <Link href={`${SITE_URL}/dash`}>
              <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-primary transition-colors h-8 px-0 font-bold uppercase tracking-widest text-[10px]">
                <ArrowLeft className="w-4 h-4" /> Voltar ao Dashboard
              </Button>
            </Link>
            <Link href={`/growth`}>
              <Button size="sm" className="rounded-xl h-9 font-black uppercase tracking-widest text-[10px] gap-2">Growth & MRR</Button>
            </Link>
          </div>
          
          <div className="grid gap-6 md:grid-cols-3">
             <Card className="rounded-2xl border-none shadow-sm">
                <CardHeader className="pb-2">
                   <CardTitle className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Total de Leads</CardTitle>
                </CardHeader>
                <CardContent>
                   <div className="text-3xl font-black">{leadsList?.length || 0}</div>
                </CardContent>
             </Card>
             <Card className="rounded-2xl border-none shadow-sm">
                <CardHeader className="pb-2">
                   <CardTitle className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Tickets Abertos</CardTitle>
                </CardHeader>
                <CardContent>
                   <div className="text-3xl font-black">{ticketsList?.length || 0}</div>
                </CardContent>
             </Card>
             <Card className="rounded-2xl border-none shadow-sm bg-primary/5">
                <CardHeader className="pb-2">
                   <CardTitle className="text-[10px] font-black uppercase tracking-widest text-primary">Setup Completo</CardTitle>
                </CardHeader>
                <CardContent>
                   <div className="text-3xl font-black text-primary">{setupMetrics.percentage}%</div>
                </CardContent>
             </Card>
          </div>

          <Tabs defaultValue="leads" className="w-full">
            <TabsList className="bg-background border rounded-xl h-12 p-1 gap-1 w-full justify-start overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <TabsTrigger value="leads" className="rounded-lg text-[10px] font-black uppercase tracking-widest shrink-0 flex-1 px-4">Usuários</TabsTrigger>
              <TabsTrigger value="payments" className="rounded-lg text-[10px] font-black uppercase tracking-widest shrink-0 flex-1 px-4">Pagamentos</TabsTrigger>
              <TabsTrigger value="refunds" className="rounded-lg text-[10px] font-black uppercase tracking-widest shrink-0 flex-1 px-4">Reembolsos{pendingRefunds > 0 && <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] text-white">{pendingRefunds}</span>}</TabsTrigger>
              <TabsTrigger value="actions" className="rounded-lg text-[10px] font-black uppercase tracking-widest shrink-0 flex-1 px-4">Ações</TabsTrigger>
            </TabsList>
            
            <TabsContent value="leads" className="pt-6">
              <Card className="rounded-[2rem] border-none shadow-xl overflow-hidden">
                 <Table>
                    <TableHeader className="bg-muted/30">
                       <TableRow>
                          <TableHead className="text-[9px] font-black uppercase">Empresa</TableHead>
                          <TableHead className="text-[9px] font-black uppercase">Plano</TableHead>
                          <TableHead className="text-[9px] font-black uppercase">Setup</TableHead>
                          <TableHead className="text-[9px] font-black uppercase text-right">Ações</TableHead>
                       </TableRow>
                    </TableHeader>
                    <TableBody>
                       {sortedLeads.map((u: any) => (
                         <TableRow key={u.id} className="hover:bg-muted/10">
                            <TableCell>
                               <div className="flex flex-col">
                                  <span className="font-bold text-xs">{u.companyName}</span>
                                  <span className="text-[10px] text-muted-foreground">{u.email}</span>
                               </div>
                            </TableCell>
                            <TableCell>
                               <Badge variant="secondary" className="text-[8px] font-black uppercase text-primary">{u.membershipStatus === 'enterprise' ? 'PRO' : u.membershipStatus === 'gold' ? 'PREMIUM' : u.membershipStatus}</Badge>
                            </TableCell>
                            <TableCell>
                               <div className="w-20">
                                  <Progress value={u.testimonialsCount > 0 ? 100 : 30} className="h-1" />
                               </div>
                            </TableCell>
                            <TableCell className="text-right">
                               <Button variant="ghost" size="sm" onClick={() => handleOpenUserDetail(u.id)} className="h-8 w-8 p-0 rounded-full"><Eye className="w-4 h-4" /></Button>
                            </TableCell>
                         </TableRow>
                       ))}
                    </TableBody>
                 </Table>
              </Card>
            </TabsContent>

            <TabsContent value="payments" className="pt-6">
               <Card className="rounded-[2rem] border-none shadow-xl overflow-hidden">
                  {eventsLoading ? (
                    <div className="p-10 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
                  ) : !paymentEvents || paymentEvents.length === 0 ? (
                    <div className="p-6 text-center opacity-40">
                      <CreditCard className="w-12 h-12 mx-auto mb-4" />
                      <p className="text-xs font-bold uppercase tracking-widest">Nenhuma transação recebida ainda</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader className="bg-muted/30">
                          <TableRow>
                            <TableHead className="text-[9px] font-black uppercase">Data</TableHead>
                            <TableHead className="text-[9px] font-black uppercase">Cliente</TableHead>
                            <TableHead className="text-[9px] font-black uppercase">Produto / Evento</TableHead>
                            <TableHead className="text-[9px] font-black uppercase">Resultado</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {paymentEvents.map((ev: any) => {
                            const outcomes: Record<string, { label: string; className: string }> = {
                              activated: { label: 'Plano ativado', className: 'bg-green-500/10 text-green-600' },
                              deactivated: { label: 'Plano removido', className: 'bg-orange-500/10 text-orange-600' },
                              unmatched: { label: 'Cliente não encontrado', className: 'bg-destructive/10 text-destructive' },
                              pending_claim: { label: 'Aguardando resgate', className: 'bg-blue-500/10 text-blue-600' },
                              claimed: { label: 'Resgatado', className: 'bg-green-500/10 text-green-600' },
                              ignored: { label: 'Sem ação', className: 'bg-muted text-muted-foreground' },
                            };
                            const out = outcomes[ev.outcome];
                            const date = ev.createdAt?.toDate?.();
                            return (
                              <TableRow key={ev.id} className="hover:bg-muted/10">
                                <TableCell className="text-[10px] font-bold whitespace-nowrap">
                                  {date ? date.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'}
                                </TableCell>
                                <TableCell className="text-[10px] font-medium break-all">{ev.customerEmail}</TableCell>
                                <TableCell>
                                  <div className="flex flex-col">
                                    <span className="font-bold text-xs">{ev.productName}</span>
                                    <span className="text-[10px] text-muted-foreground">{ev.eventType}</span>
                                  </div>
                                </TableCell>
                                <TableCell>
                                  {out ? (
                                    <div className="flex flex-col gap-1 items-start">
                                      <Badge variant="secondary" className={cn('text-[8px] font-black uppercase border-none', out.className)}>{out.label}</Badge>
                                      {ev.reason && <span className="text-[9px] text-muted-foreground">{ev.reason}</span>}
                                    </div>
                                  ) : (
                                    <span className="text-[10px] text-muted-foreground">{ev.status || '—'}</span>
                                  )}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  )}
               </Card>
            </TabsContent>

            <TabsContent value="refunds" className="pt-6">
               <Card className="rounded-[2rem] border-none shadow-xl overflow-hidden">
                  {!refundRequests || refundRequests.length === 0 ? (
                    <div className="p-6 text-center opacity-40"><p className="text-xs font-bold uppercase tracking-widest">Nenhum pedido de reembolso</p></div>
                  ) : (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader className="bg-muted/30">
                          <TableRow>
                            <TableHead className="text-[9px] font-black uppercase">Data</TableHead>
                            <TableHead className="text-[9px] font-black uppercase">Cliente</TableHead>
                            <TableHead className="text-[9px] font-black uppercase">Motivo</TableHead>
                            <TableHead className="text-[9px] font-black uppercase">Situação</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {refundRequests.map((r: any) => (
                            <TableRow key={r.id}>
                              <TableCell className="text-[10px] font-bold whitespace-nowrap">{r.createdAt?.toDate?.().toLocaleDateString('pt-BR') || '—'}</TableCell>
                              <TableCell>
                                <div className="flex flex-col">
                                  <span className="font-bold text-xs">{r.companyName || '—'}</span>
                                  <span className="text-[10px] text-muted-foreground break-all">{r.email}</span>
                                  <span className="text-[9px] text-muted-foreground uppercase">{r.plan === 'enterprise' ? 'PRO' : 'PREMIUM'}{r.windowUnknown ? ' • conferir prazo' : ''}</span>
                                </div>
                              </TableCell>
                              <TableCell className="text-[10px] max-w-[220px] break-words">{r.reason || '—'}</TableCell>
                              <TableCell>
                                {r.status === 'pending' ? (
                                  <div className="flex flex-col gap-1 items-start">
                                    <Badge variant="secondary" className="text-[8px] font-black uppercase border-none bg-orange-500/10 text-orange-600">Pendente</Badge>
                                    <Button size="sm" variant="outline" onClick={() => resolveRefund(r.id)} className="h-7 rounded-lg text-[9px] font-black uppercase">Marcar resolvido</Button>
                                  </div>
                                ) : (
                                  <Badge variant="secondary" className="text-[8px] font-black uppercase border-none">{r.status === 'refunded' ? 'Reembolsado' : 'Resolvido'}</Badge>
                                )}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
               </Card>
            </TabsContent>

            <TabsContent value="actions" className="pt-6">
               <div className="grid gap-4 md:grid-cols-2">
                  <Link href={`/support`}>
                    <Card className="p-6 hover:bg-muted/10 transition-colors cursor-pointer rounded-2xl border-none shadow-sm flex items-center justify-between">
                       <div className="flex items-center gap-4">
                          <div className="p-3 rounded-xl bg-primary/10 text-primary"><Headphones className="w-6 h-6" /></div>
                          <div><p className="font-black text-xs uppercase">Fila de Suporte</p><p className="text-[10px] text-muted-foreground">Responder chamados abertos</p></div>
                       </div>
                       <ChevronRight className="w-4 h-4 opacity-20" />
                    </Card>
                  </Link>
                  <Link href={`/advanced`}>
                    <Card className="p-6 hover:bg-muted/10 transition-colors cursor-pointer rounded-2xl border-none shadow-sm flex items-center justify-between">
                       <div className="flex items-center gap-4">
                          <div className="p-3 rounded-xl bg-orange-500/10 text-orange-600"><Megaphone className="w-6 h-6" /></div>
                          <div><p className="font-black text-xs uppercase">Avisos Globais</p><p className="text-[10px] text-muted-foreground">Enviar mensagens no Dash</p></div>
                       </div>
                       <ChevronRight className="w-4 h-4 opacity-20" />
                    </Card>
                  </Link>
               </div>
            </TabsContent>
          </Tabs>
        </div>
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

      {/* Sheet para Detalhes do Usuário */}
      <Sheet open={isDetailOpen} onOpenChange={setIsUserDetailOpen}>
         <SheetContent className="w-full sm:max-w-md overflow-y-auto">
            <SheetHeader>
               <SheetTitle className="text-xl font-black uppercase">Gerenciar Conta</SheetTitle>
               <SheetDescription>Ajuste as permissões de {selectedUser?.companyName}</SheetDescription>
            </SheetHeader>
            <div className="py-8 space-y-8">
               <div className="space-y-4">
                  <Label className="text-[10px] font-black uppercase tracking-widest opacity-60">Status do Plano</Label>
                  <Select value={newPlanStatus} onValueChange={setNewPlanStatus}>
                     <SelectTrigger className="h-12 rounded-xl">
                        <SelectValue placeholder="Selecione o plano" />
                     </SelectTrigger>
                     <SelectContent>
                        <SelectItem value="base">Base (legado)</SelectItem>
                        <SelectItem value="gold">Proova AI Premium</SelectItem>
                        <SelectItem value="enterprise">Proova AI PRO</SelectItem>
                        <SelectItem value="expired">Expirado (teste encerrado)</SelectItem>
                     </SelectContent>
                  </Select>
                  <Button onClick={handleUpdatePlan} disabled={isUpdatingPlan} className="w-full h-12 rounded-xl font-bold">{isUpdatingPlan ? <Loader2 className="animate-spin" /> : "Atualizar Privilégios"}</Button>
               </div>

               <Separator />

               <div className="space-y-2">
                  <Label className="text-[10px] font-black uppercase tracking-widest opacity-60">Métricas</Label>
                  <div className="grid grid-cols-2 gap-4">
                     <div className="p-3 bg-muted rounded-xl text-center"><p className="text-xs font-bold">{selectedUser?.testimonialsCount || 0}</p><p className="text-[8px] uppercase">Depoimentos</p></div>
                     <div className="p-3 bg-muted rounded-xl text-center"><p className="text-xs font-bold">{selectedUser?.googleRedirectCount || 0}</p><p className="text-[8px] uppercase">G-Clicks</p></div>
                  </div>
               </div>
            </div>
         </SheetContent>
      </Sheet>
    </div>
  );
}
