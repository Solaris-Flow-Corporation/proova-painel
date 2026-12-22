'use client';

import { AcquisitionLabel } from '@/components/acquisition-label';
import { notFound } from 'next/navigation';
import { useMemo, useState } from 'react';
import { collection, query, where } from 'firebase/firestore';
import { Eye, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useCollection } from '@/firebase';
import { useAdminGate } from '@/hooks/use-admin-gate';
import { toast } from '@/hooks/use-toast';
import { PainelShell } from '@/components/painel-shell';
import { PageSkeleton } from '@/components/page-skeleton';

export default function UsuariosPage() {
  const { db, user, verified, loading, denied } = useAdminGate();

  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [isDetailOpen, setIsUserDetailOpen] = useState(false);
  const [newPlanStatus, setNewPlanStatus] = useState<string>('');
  const [isUpdatingPlan, setIsUpdatingPlan] = useState(false);

  const leadsQuery = useMemo(() => {
    if (!db || !user || !verified) return null;
    return query(collection(db, 'users'), where('isAdmin', '==', false));
  }, [db, user, verified]);
  const { data: rawLeads, loading: leadsLoading } = useCollection(leadsQuery);

  // Os dados da empresa (nome, cidade, contadores) ficam em businesses/; juntamos a 1ª empresa de cada pessoa à linha dela.
  const businessesQuery = useMemo(() => (db && verified ? collection(db, 'businesses') : null), [db, verified]);
  const { data: businessesList } = useCollection(businessesQuery);
  const leadsList = useMemo(() => {
    if (!rawLeads) return rawLeads;
    const byOwner = new Map<string, any>();
    (businessesList || []).forEach((b: any) => { if (!byOwner.has(b.ownerUid)) byOwner.set(b.ownerUid, b); });
    return rawLeads.map((u: any) => {
      const b = byOwner.get(u.id);
      return b ? { ...u, companyName: b.companyName, companySlug: b.companySlug, businessType: b.businessType, city: b.city, state: b.state, googleMapsUrl: b.googleMapsUrl, testimonialsCount: b.testimonialsCount } : u;
    });
  }, [rawLeads, businessesList]);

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
      // Pelo servidor: além do plano, ele copia ownerPlan/ownerLocked para as empresas da pessoa.
      const idToken = await user?.getIdToken();
      const res = await fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` }, body: JSON.stringify({ uid: selectedUser.id, plan: newPlanStatus }) });
      if (!res.ok) throw new Error('Não foi possível alterar o plano.');
      toast({ title: 'Plano Atualizado', description: `O status do usuário foi alterado para ${newPlanStatus.toUpperCase()}.` });
      setSelectedUser({ ...selectedUser, membershipStatus: newPlanStatus });
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro ao Atualizar', description: err.message });
    } finally {
      setIsUpdatingPlan(false);
    }
  };

  if (loading) return <PageSkeleton />;
  if (denied) notFound();

  return (
    <PainelShell title="Usuários" description="Leads cadastrados, plano de cada um e andamento do setup.">
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="rounded-2xl border-none shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="font-body text-xs font-semibold text-muted-foreground">Total de leads</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black">{leadsList?.length || 0}</div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-none shadow-sm bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="font-body text-xs font-semibold text-primary">Setup completo</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-black text-primary">{setupMetrics.percentage}%</div>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-[2rem] border-none shadow-xl overflow-hidden">
        {leadsLoading ? (
          <div className="p-10 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
        ) : sortedLeads.length === 0 ? (
          <div className="p-6 text-center opacity-40"><p className="text-xs font-bold uppercase tracking-widest">Nenhum usuário ainda</p></div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/30">
                <TableRow>
                  <TableHead className="text-[9px] font-black uppercase">Empresa</TableHead>
                  <TableHead className="text-[9px] font-black uppercase">Canal de aquisição</TableHead>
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
                      <AcquisitionLabel value={u.attribution} />
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="text-[8px] font-black uppercase text-primary">{u.membershipStatus === 'enterprise' ? 'Anual' : u.membershipStatus === 'gold' ? 'Mensal' : u.membershipStatus}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="w-20">
                        <Progress value={u.testimonialsCount > 0 ? 100 : 30} className="h-1" />
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="sm" onClick={() => handleOpenUserDetail(u.id)} aria-label={`Gerenciar ${u.companyName || u.email}`} className="h-8 w-8 p-0 rounded-full"><Eye className="w-4 h-4" /></Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      <Sheet open={isDetailOpen} onOpenChange={setIsUserDetailOpen}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle className="text-xl font-bold">Gerenciar conta</SheetTitle>
            <SheetDescription>Ajuste as permissões de {selectedUser?.companyName}</SheetDescription>
          </SheetHeader>
          <div className="py-8 space-y-8">
            <div className="space-y-4">
              <Label className="text-[10px] font-black uppercase tracking-widest opacity-60">Status do Plano</Label>
              <Select value={newPlanStatus} onValueChange={setNewPlanStatus}>
                <SelectTrigger className="h-12 rounded-xl"><SelectValue placeholder="Selecione o plano" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="base">Base (legado)</SelectItem>
                  <SelectItem value="starter">Starter</SelectItem>
                  <SelectItem value="gold">Mensal</SelectItem>
                  <SelectItem value="enterprise">Anual</SelectItem>
                  <SelectItem value="expired">Expirado (teste encerrado)</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={handleUpdatePlan} disabled={isUpdatingPlan} className="w-full h-12 rounded-xl font-bold">{isUpdatingPlan ? <Loader2 className="animate-spin" /> : 'Atualizar Privilégios'}</Button>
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
    </PainelShell>
  );
}
