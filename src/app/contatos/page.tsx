'use client';

import { notFound } from 'next/navigation';
import { useMemo, useState } from 'react';
import { collection, doc, query, orderBy, limit, updateDoc, arrayUnion, serverTimestamp } from 'firebase/firestore';
import { CheckCheck, Clock, Loader2, MessageCircle, Search, UserRoundCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useFirestore, useUser, useCollection, useDoc } from '@/firebase';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { formatBrWhatsapp, whatsappLink } from '@/lib/whatsapp';
import { PainelHeader } from '@/components/painel-header';
import { PageSkeleton } from '@/components/page-skeleton';

/** Etapas simples de acompanhamento das boas-vindas (CRM enxuto). 'pending' é o valor gravado pelo app para "Novo". */
const STAGES = [
  { key: 'pending', label: 'Novo', tone: 'bg-amber-500/15 text-amber-700 dark:text-amber-400' },
  { key: 'contacted', label: 'Contatado', tone: 'bg-blue-500/15 text-blue-700 dark:text-blue-400' },
  { key: 'replied', label: 'Respondeu', tone: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400' },
  { key: 'feedback', label: 'Deu feedback', tone: 'bg-violet-500/15 text-violet-700 dark:text-violet-400' },
  { key: 'no_reply', label: 'Sem retorno', tone: 'bg-muted text-muted-foreground' },
] as const;
type StageKey = (typeof STAGES)[number]['key'];
const stageOf = (k?: string) => STAGES.find((s) => s.key === k) || STAGES[0];

const toDate = (t: any): Date | null => (t?.toDate ? t.toDate() : t?.seconds ? new Date(t.seconds * 1000) : null);
const fmt = (d: Date | null) => (d ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-');

export default function ContatosPage() {
  const db = useFirestore();
  const { user, loading: authLoading } = useUser();
  const userDocRef = useMemo(() => (db && user ? doc(db, 'users', user.uid) : null), [db, user]);
  const { data: userData } = useDoc(userDocRef);

  const [filter, setFilter] = useState<'all' | StageKey>('pending');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const contactsQuery = useMemo(
    () => (db && user && userData?.isAdmin ? query(collection(db, 'support_contacts'), orderBy('createdAt', 'desc'), limit(500)) : null),
    [db, user, userData]
  );
  const { data: contacts, loading } = useCollection<any>(contactsQuery);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: contacts?.length || 0 };
    STAGES.forEach((s) => (c[s.key] = 0));
    (contacts || []).forEach((x: any) => { c[stageOf(x.welcomeStatus).key]++; });
    return c;
  }, [contacts]);

  const list = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (contacts || []).filter((c: any) => {
      if (filter !== 'all' && stageOf(c.welcomeStatus).key !== filter) return false;
      if (!term) return true;
      return [c.name, c.email, c.whatsapp].some((v) => String(v || '').toLowerCase().includes(term));
    });
  }, [contacts, filter, search]);

  const setStage = async (c: any, stage: StageKey) => {
    if (!db) return;
    setBusyId(c.id);
    try {
      await updateDoc(doc(db, 'support_contacts', c.id), {
        welcomeStatus: stage,
        updatedAt: serverTimestamp(),
        ...(stage === 'contacted' && !c.contactedAt ? { contactedAt: serverTimestamp(), contactedBy: user?.email || '' } : {}),
        history: arrayUnion({ stage, at: Date.now(), by: user?.email || '' }),
      });
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Não foi possível atualizar', description: e?.message });
    } finally { setBusyId(null); }
  };

  const saveNote = async (c: any) => {
    if (!db) return;
    const text = (notes[c.id] ?? c.note ?? '').trim();
    if (text === (c.note || '')) return;
    try { await updateDoc(doc(db, 'support_contacts', c.id), { note: text, updatedAt: serverTimestamp() }); toast({ title: 'Nota salva' }); }
    catch (e: any) { toast({ variant: 'destructive', title: 'Não foi possível salvar a nota', description: e?.message }); }
  };

  if (authLoading || (user && !userData)) return <PageSkeleton />;
  if (!userData?.isAdmin) notFound();

  const welcome = (name: string) =>
    `Olá, ${String(name || '').split(' ')[0] || 'tudo bem'}! Aqui é do suporte do Proova AI. Seja muito bem-vindo(a)! Estamos à disposição para ajudar você a começar. Como está sendo sua primeira experiência?`;

  return (
    <div className="min-h-screen bg-muted/30 font-body text-foreground flex flex-col">
      <PainelHeader />
      <main className="container mx-auto p-4 md:p-6 space-y-6 flex-1 max-w-5xl pt-10">
        <header className="space-y-1">
          <h1 className="text-2xl md:text-3xl font-bold font-headline tracking-tight flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-primary/10 text-primary"><MessageCircle className="w-6 h-6" /></span>
            Boas-vindas por WhatsApp
          </h1>
          <p className="text-sm text-muted-foreground font-medium">Quem se cadastrou e autorizou contato do suporte. Meta: primeiro contato em até 24 horas.</p>
        </header>

        <div className="flex flex-col md:flex-row gap-3 md:items-center">
          <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[{ key: 'all', label: 'Todos' }, ...STAGES].map((s) => (
              <button key={s.key} onClick={() => setFilter(s.key as any)}
                className={cn('shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors',
                  filter === s.key ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-primary/5')}>
                {s.label} <span className="opacity-70">{counts[s.key] ?? 0}</span>
              </button>
            ))}
          </div>
          <div className="relative md:ml-auto md:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground/50" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar nome, e-mail ou número" className="h-9 pl-9 rounded-xl" />
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-16"><Loader2 className="animate-spin text-primary" /></div>
        ) : list.length === 0 ? (
          <Card className="p-10 text-center text-sm font-medium text-muted-foreground rounded-2xl">Nenhum contato nesta etapa.</Card>
        ) : (
          <div className="space-y-3">
            {list.map((c: any) => {
              const st = stageOf(c.welcomeStatus);
              const created = toDate(c.createdAt);
              const hoursWaiting = created ? (Date.now() - created.getTime()) / 36e5 : 0;
              const late = st.key === 'pending' && hoursWaiting > 24;
              const history: any[] = Array.isArray(c.history) ? c.history : [];
              const last = history[history.length - 1];
              return (
                <Card key={c.id} className={cn('p-4 md:p-5 rounded-2xl border-none shadow-sm space-y-3', late && 'ring-1 ring-amber-500/50')}>
                  <div className="flex flex-wrap items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-black truncate">{c.name || 'Sem nome'}</p>
                      <p className="text-xs text-muted-foreground font-medium truncate">{c.email}</p>
                      <p className="text-sm font-bold mt-1">{formatBrWhatsapp(c.whatsapp)}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5">
                      <Badge className={cn('border-none text-[10px] font-black uppercase tracking-widest', st.tone)}>{st.label}</Badge>
                      <span className={cn('flex items-center gap-1 text-[10px] font-medium', late ? 'text-amber-600 font-black' : 'text-muted-foreground')}>
                        <Clock className="w-3 h-3" /> {late ? `${Math.floor(hoursWaiting)}h sem contato · ` : ''}cadastro {fmt(created)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button asChild size="sm" className="rounded-xl gap-1.5 bg-[#25D366] hover:bg-[#1fb857] text-white font-black">
                      <a href={whatsappLink(c.whatsapp, welcome(c.name))} target="_blank" rel="noopener noreferrer"><MessageCircle className="w-4 h-4" /> Abrir WhatsApp</a>
                    </Button>
                    {st.key === 'pending' && (
                      <Button size="sm" variant="outline" className="rounded-xl gap-1.5 font-black border-primary/30 text-primary" disabled={busyId === c.id} onClick={() => setStage(c, 'contacted')}>
                        {busyId === c.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserRoundCheck className="w-4 h-4" />} Confirmar contato
                      </Button>
                    )}
                    <Select value={st.key} onValueChange={(v) => setStage(c, v as StageKey)} disabled={busyId === c.id}>
                      <SelectTrigger className="h-9 w-[160px] rounded-xl text-xs font-bold"><SelectValue /></SelectTrigger>
                      <SelectContent>{STAGES.map((s) => <SelectItem key={s.key} value={s.key}>{s.label}</SelectItem>)}</SelectContent>
                    </Select>
                    {c.contactedAt && (
                      <span className="flex items-center gap-1 text-[10px] font-medium text-muted-foreground"><CheckCheck className="w-3 h-3 text-primary/60" /> contatado {fmt(toDate(c.contactedAt))}{c.contactedBy ? ` por ${String(c.contactedBy).split('@')[0]}` : ''}</span>
                    )}
                  </div>

                  <Textarea
                    rows={2}
                    placeholder="Anotação (o que respondeu, feedback, próximos passos)..."
                    value={notes[c.id] ?? c.note ?? ''}
                    onChange={(e) => setNotes((n) => ({ ...n, [c.id]: e.target.value }))}
                    onBlur={() => saveNote(c)}
                    maxLength={1000}
                    className="rounded-xl bg-muted/30 border-transparent text-sm"
                  />
                  {last && <p className="text-[10px] font-medium text-muted-foreground">Última mudança: {stageOf(last.stage).label} em {fmt(new Date(last.at))}{last.by ? ` · ${String(last.by).split('@')[0]}` : ''}</p>}
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
