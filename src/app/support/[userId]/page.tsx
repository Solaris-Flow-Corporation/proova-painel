'use client';

import { useState, useMemo, useEffect, useRef, use } from 'react';
import Image from 'next/image';
import { 
  ArrowLeft, 
  Send, 
  Loader2, 
  User, 
  Bot,
  Shield,
  Headphones,
  CheckCheck,
  ExternalLink,
  MessageSquare,
  Clock,
  Sparkles,
  CheckCircle2,
  ChevronDown
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ThemeToggle } from '@/components/theme-toggle';
import { formatMessage } from '@/components/format-message';
import { closeSupportTicket } from '@/lib/support-close';
import { useFirestore, useCollection, useDoc, useUser } from '@/firebase';
import { 
  collection, 
  addDoc, 
  serverTimestamp, 
  query, 
  orderBy, 
  limit, 
  doc, 
  where, 
  getDocs,
  updateDoc,
  Timestamp,
  writeBatch
} from 'firebase/firestore';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { notifySupportPresence } from '@/app/actions/support-actions';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { PageSkeleton } from '@/components/page-skeleton';

export default function AdminChatPage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = use(params);
  const db = useFirestore();
  const router = useRouter();
  const { user: adminUser } = useUser();
  
  const [message, setMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);
  const [showJump, setShowJump] = useState(false);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const targetUserRef = useMemo(() => (db ? doc(db, 'users', userId) : null), [db, userId]);
  const { data: targetUserData, loading: userLoading } = useDoc(targetUserRef);
  const targetBizRef = useMemo(() => (db && targetUserData?.activeBusinessId ? doc(db, 'businesses', targetUserData.activeBusinessId) : null), [db, targetUserData?.activeBusinessId]);
  const { data: targetBizData } = useDoc(targetBizRef);

  // Ticket para monitorar digitação e presença
  const ticketQuery = useMemo(() => {
    if (!db || !userId) return null;
    return query(collection(db, 'support_tickets'), where('userId', '==', userId), limit(1));
  }, [db, userId]);

  const { data: tickets } = useCollection(ticketQuery);
  const activeTicket = tickets?.[0] as any;
  const isUserTyping = activeTicket?.isUserTyping === true;

  const messagesQuery = useMemo(() => {
    if (!db || !userId) return null;
    return query(
      collection(db, 'users', userId, 'support_messages'),
      orderBy('createdAt', 'asc'),
      limit(100)
    );
  }, [db, userId]);

  const { data: messages, loading: messagesLoading } = useCollection(messagesQuery);

  useEffect(() => {
    if (!db || !userId || !adminUser) return;

    async function setPresence() {
      const ticketsRef = collection(db, 'support_tickets');
      const q = query(ticketsRef, where('userId', '==', userId), limit(1));
      const snap = await getDocs(q);

      if (!snap.empty) {
        const ticketDoc = snap.docs[0];
        await updateDoc(ticketDoc.ref, { 
          isSupportInChat: true,
          supportEnteredAt: serverTimestamp()
        });

        if (!ticketDoc.data().supportEnteredAt) {
          await addDoc(collection(db, 'users', userId, 'support_messages'), {
            text: "Um consultor humano acaba de entrar no chat para te atender. 🎧",
            sender: 'support',
            createdAt: serverTimestamp(),
            isSystem: true
          });
          adminUser?.getIdToken().then((tk) => notifySupportPresence(userId, tk)).catch(() => {});
        }
      }
    }

    setPresence();

    return () => {
      const clearPresence = async () => {
        const q = query(collection(db, 'support_tickets'), where('userId', '==', userId), limit(1));
        const snap = await getDocs(q);
        if (!snap.empty) {
          await updateDoc(snap.docs[0].ref, { 
            isSupportInChat: false, 
            isSupportTyping: false 
          });
        }
      };
      clearPresence();
    };
  }, [db, userId, adminUser]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && nearBottomRef.current) el.scrollTop = el.scrollHeight;
  }, [messages, isUserTyping]);

  const handleTyping = () => {
    if (!activeTicket || !db) return;

    if (!activeTicket.isSupportTyping) {
      updateDoc(doc(db, 'support_tickets', activeTicket.id), { isSupportTyping: true });
    }

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

    typingTimeoutRef.current = setTimeout(() => {
      updateDoc(doc(db, 'support_tickets', activeTicket.id), { isSupportTyping: false });
    }, 3000);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !db || isSending) return;

    const text = message.trim();
    setIsSending(true);
    setMessage('');

    if (activeTicket) {
      updateDoc(doc(db, 'support_tickets', activeTicket.id), { isSupportTyping: false });
    }

    try {
      await addDoc(collection(db, 'users', userId, 'support_messages'), {
        text,
        sender: 'support',
        createdAt: serverTimestamp()
      });
    } catch (err) {
      console.error(err);
    } finally {
      setIsSending(false);
    }
  };

  const [confirmClose, setConfirmClose] = useState(false);
  const handleResolveSupport = async () => {
    if (!db || isResolving) return;
    if (!confirmClose) {
      setConfirmClose(true);
      setTimeout(() => setConfirmClose(false), 4000);
      return;
    }
    setIsResolving(true);
    try {
      await closeSupportTicket(db, userId);
      toast({ title: 'Atendimento concluído', description: 'O ticket foi fechado e o assistente reativado.' });
      router.push('/support');
    } catch (err) {
      toast({ variant: 'destructive', title: 'Erro ao concluir' });
      setIsResolving(false);
      setConfirmClose(false);
    }
  };

  const tsToDate = (t: any): Date | null => (t?.toDate ? t.toDate() : t?.seconds ? new Date(t.seconds * 1000) : null);
  const dayLabel = (d: Date) => {
    const today = new Date();
    const y = new Date(); y.setDate(today.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return 'Hoje';
    if (d.toDateString() === y.toDateString()) return 'Ontem';
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  };
  const timeLabel = (t: any) => { const d = tsToDate(t); return d ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'enviando'; };

  if (userLoading || messagesLoading) {
    return <PageSkeleton />;
  }

  const jump = () => { const el = scrollRef.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' }); setShowJump(false); };
  const onScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    nearBottomRef.current = near;
    setShowJump(!near);
  };
  const dots = (cls: string) => (
    <span className="flex gap-1 items-center">
      {[0, 1, 2].map((i) => <span key={i} className={cn('w-1.5 h-1.5 rounded-full animate-bounce', cls)} style={{ animationDelay: `${i * 0.15}s` }} />)}
    </span>
  );
  const list: any[] = messages || [];

  return (
    <div className="h-[100dvh] flex flex-col font-body text-foreground overflow-hidden bg-muted/30">
      <main className="flex-1 min-h-0">
        <div className="h-full max-w-4xl mx-auto lg:p-6 flex">
          <section className="flex-1 min-w-0 flex flex-col bg-surface lg:border lg:rounded-3xl lg:shadow-xl overflow-hidden">
            {/* Cabeçalho do chat */}
            <div className="flex items-center gap-3 px-4 py-3 border-b shrink-0">
              <Button variant="ghost" size="icon" onClick={() => router.back()} className="h-9 w-9 rounded-xl text-muted-foreground shrink-0" aria-label="Voltar">
                <ArrowLeft className="w-5 h-5" />
              </Button>
              <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0"><User className="w-5 h-5" /></div>
              <div className="min-w-0 flex-1">
                <h1 className="text-sm font-black tracking-tight truncate">{targetUserData?.name || 'Usuário'}</h1>
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', isUserTyping ? 'bg-green-500 animate-pulse' : 'bg-primary/60')} />
                  <span className="text-[11px] font-medium text-muted-foreground truncate">
                    {isUserTyping ? 'Digitando...' : [targetUserData?.membershipStatus, targetBizData?.companyName].filter(Boolean).join(' · ') || 'Sessão ativa'}
                  </span>
                </div>
              </div>
              <ThemeToggle className="flex shrink-0 border-none bg-transparent shadow-none hover:bg-transparent" />
              <Button
                onClick={handleResolveSupport}
                disabled={isResolving || !activeTicket}
                className={cn('h-9 rounded-xl gap-1.5 font-black text-xs shrink-0', confirmClose ? 'bg-green-600 hover:bg-green-700 text-white' : 'bg-green-600/10 text-green-700 hover:bg-green-600/20 dark:text-green-400')}
              >
                {isResolving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                {confirmClose ? 'Confirmar?' : 'Concluir'}
              </Button>
            </div>

            {/* Mensagens */}
            <div className="relative flex-1 min-h-0">
              <div ref={scrollRef} onScroll={onScroll} className="h-full overflow-y-auto overscroll-contain px-3 sm:px-6 py-5 space-y-1">
                {list.length === 0 && <p className="text-center text-xs text-muted-foreground font-medium py-10">Nenhuma mensagem ainda.</p>}
                {list.map((msg: any, idx: number) => {
                  const mine = msg.sender === 'support';
                  const d = tsToDate(msg.createdAt);
                  const prev = list[idx - 1];
                  const pd = prev ? tsToDate(prev.createdAt) : null;
                  const newDay = d && (!pd || pd.toDateString() !== d.toDateString());
                  const grouped = prev && prev.sender === msg.sender && !newDay && !prev.isSystem && !msg.isSystem;
                  const next = list[idx + 1];
                  const lastOfGroup = !next || next.sender !== msg.sender || next.isSystem;
                  return (
                    <div key={msg.id || idx}>
                      {newDay && d && (
                        <div className="flex justify-center py-3">
                          <span className="text-[10px] font-black uppercase tracking-widest text-muted-foreground bg-muted/50 rounded-full px-3 py-1">{dayLabel(d)}</span>
                        </div>
                      )}
                      {msg.isSystem ? (
                        <div className="flex justify-center mt-3">
                          <span className="text-[11px] font-bold text-primary bg-primary/5 border border-dashed border-primary/20 rounded-full px-3 py-1 whitespace-pre-wrap text-center">{formatMessage(msg.text)}</span>
                        </div>
                      ) : (
                        <div className={cn('flex', mine ? 'justify-end' : 'justify-start', grouped ? 'mt-0.5' : 'mt-3')}>
                          <div className={cn('max-w-[88%] sm:max-w-[75%] flex flex-col', mine ? 'items-end' : 'items-start')}>
                            <div className={cn(
                              'px-3.5 py-2.5 text-[13px] sm:text-sm leading-relaxed whitespace-pre-wrap break-words shadow-sm',
                              mine ? 'bg-primary text-white rounded-2xl rounded-br-md' : 'bg-muted/50 border rounded-2xl rounded-bl-md'
                            )}>
                              {formatMessage(msg.text)}
                            </div>
                            {lastOfGroup && (
                              <div className="flex items-center gap-1 px-1 mt-1 text-[10px] font-medium text-muted-foreground">
                                {!mine && <span>Usuário ·</span>}
                                <span>{timeLabel(msg.createdAt)}</span>
                                {mine && d && <CheckCheck className="w-3 h-3 text-primary/60" />}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
                {isUserTyping && (
                  <div className="flex justify-start mt-3 animate-in fade-in duration-300">
                    <div className="bg-muted/50 border rounded-2xl rounded-bl-md px-4 py-3">{dots('bg-primary/60')}</div>
                  </div>
                )}
              </div>
              {showJump && (
                <button type="button" onClick={jump}
                  className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-primary text-white text-xs font-black px-3.5 py-2 shadow-lg animate-in fade-in zoom-in">
                  <ChevronDown className="w-4 h-4" /> Novas mensagens
                </button>
              )}
            </div>

            {/* Campo de envio */}
            <div className="border-t bg-surface shrink-0">
              <form onSubmit={handleSendMessage} className="flex items-end gap-2 p-3 sm:px-6 sm:pb-4">
                <Textarea
                  value={message}
                  rows={1}
                  onChange={(e) => { setMessage(e.target.value); handleTyping(); }}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(e as any); } }}
                  maxLength={1000}
                  placeholder="Escreva sua resposta..."
                  className="min-h-[44px] max-h-32 resize-none rounded-2xl bg-muted/30 border-transparent text-base sm:text-sm font-medium py-3"
                  disabled={isResolving}
                />
                <Button type="submit" size="icon" className="h-11 w-11 rounded-xl shrink-0 shadow-lg" disabled={!message.trim() || isSending || isResolving} aria-label="Enviar">
                  {isSending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                </Button>
              </form>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
