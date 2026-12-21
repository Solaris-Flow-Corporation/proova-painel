import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import type { totals } from '@/lib/billing';
import { type Dashboard } from '@/lib/painel-metrics';
import { AreaChart, BarChart, Donut, HBars } from '@/components/charts';

export const PERIODS = [{ days: 7, label: '7 dias' }, { days: 30, label: '30 dias' }, { days: 90, label: '90 dias' }] as const;

const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const pct = (n: number | null, digits = 1) => (n === null ? '—' : `${(n * 100).toFixed(digits).replace('.', ',')}%`);

const OUTCOME_LABEL: Record<string, { label: string; className: string }> = {
  activated: { label: 'Plano ativado', className: 'text-green-500' },
  claimed: { label: 'Resgatado', className: 'text-green-500' },
  deactivated: { label: 'Plano removido', className: 'text-orange-500' },
  pending_claim: { label: 'Aguardando resgate', className: 'text-blue-500' },
  unmatched: { label: 'Cliente não encontrado', className: 'text-destructive' },
  ignored: { label: 'Sem ação', className: 'text-muted-foreground' },
};

function Kpi({ title, value, hint, href, highlight, loading }: { title: string; value: string; hint?: string; href?: string; highlight?: boolean; loading?: boolean }) {
  const body = (
    <Card className={cn('h-full rounded-2xl border border-border/40 shadow-sm transition-all', href && 'hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md', highlight && 'bg-primary/5')}>
      <CardHeader className="px-4 pb-2 md:px-6">
        <CardTitle className={cn('font-body text-xs font-semibold', highlight ? 'text-primary' : 'text-muted-foreground')}>{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1 px-4 md:px-6">
        {loading ? <Skeleton className="h-9 w-24" /> : <div className={cn('text-lg font-black sm:text-2xl md:text-3xl', highlight && 'text-primary')}>{value}</div>}
        {hint && <p className="text-[10px] leading-snug text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
  return href ? <Link href={href} className="rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-primary/40">{body}</Link> : body;
}

function Panel({ title, description, children, className }: { title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <Card className={cn('rounded-[1.5rem] border border-border/40 shadow-sm', className)}>
      <CardHeader className="pb-3">
        <CardTitle className="text-xs font-black uppercase tracking-wider">{title}</CardTitle>
        {description && <CardDescription className="text-[10px] leading-snug">{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}


/** Parte visual do dashboard da Visão geral: recebe as métricas prontas (ou null enquanto carrega). */
export function DashboardView({ m, ready, days, onDaysChange }: { m: (Dashboard & { sales: ReturnType<typeof totals> }) | null; ready: boolean; days: number; onDaysChange: (d: number) => void }) {
  const periodLabel = PERIODS.find((p) => p.days === days)!.label;
  return (
    <>
      <div className="flex justify-end">
        <div className="inline-flex rounded-xl border bg-background p-1" role="group" aria-label="Período">
          {PERIODS.map((p) => (
            <button key={p.days} type="button" onClick={() => onDaysChange(p.days)} aria-pressed={days === p.days}
              className={cn('rounded-lg px-4 py-1.5 text-[10px] font-black uppercase tracking-widest transition-colors', days === p.days ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-primary/5')}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        <Kpi loading={!ready} title="Vendas brutas" value={m ? brl(m.sales.gross) : ''} hint={periodLabel} href="/pagamentos" />
        <Kpi loading={!ready} title="Lançamento" value={m ? brl(m.sales.launch) : ''} hint="Vendas da campanha" />
        <Kpi loading={!ready} title="Preço normal" value={m ? brl(m.sales.regular) : ''} hint="Valores dos pagamentos" />
        <Kpi loading={!ready} title="Sem valor identificado" value={m ? String(m.sales.missing) : ''} hint={m ? `Vendas no período · ${m.missing} assinaturas sem valor no MRR` : ''} />
        <Kpi loading={!ready} title="MRR" value={m ? brl(m.mrr) : ''} hint="Receita mensal recorrente" href="/growth" highlight />
        <Kpi loading={!ready} title="ARR" value={m ? brl(m.arr) : ''} hint="MRR × 12" href="/growth" highlight />
        <Kpi loading={!ready} title="Usuários" value={m ? String(m.totalUsers) : ''} hint={m ? `+${m.newUsers} nos últimos ${periodLabel}` : undefined} href="/usuarios" />
        <Kpi loading={!ready} title="Assinantes pagantes" value={m ? String(m.paying) : ''} hint={m ? `${m.starter} Starter · ${m.gold} Mensal · ${m.enterprise} Anual${m.trial ? ` · ${m.trial} em teste` : ''}` : undefined} href="/usuarios" />
      </div>
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-5">
        <Kpi loading={!ready} title="Conversão para pago" value={m ? pct(m.conversion) : ''} hint="Pagantes ÷ usuários" />
        <Kpi loading={!ready} title="Ticket médio" value={m ? brl(m.arpu) : ''} hint="MRR ÷ assinantes pagantes" />
        <Kpi loading={!ready} title="Taxa de reembolso" value={m ? pct(m.refundRate) : ''} hint={m ? (m.refundRate === null ? `Sem ativações em ${periodLabel}` : `${m.refundsInPeriod} pedido(s) ÷ ${m.activations} ativação(ões)`) : undefined} href="/reembolsos" />
        <Kpi
          loading={!ready}
          title="Taxa de churn"
          value={m ? pct(m.churn.rate, 2) : ''}
          hint={!m ? undefined : m.churn.rate === null
            ? 'Sem base inicial identificada'
            : `${m.churn.cancelled} de ${m.churn.initial} · Cancelamentos em ${periodLabel}`}
        />
        <div className="col-span-full lg:col-span-1">
          <Kpi loading={!ready} title="Reembolsos pendentes" value={m ? String(m.refundsPending) : ''} hint="Aguardando resolução" href="/reembolsos" />
        </div>
      </div>

      <div className="grid gap-4 md:gap-6 lg:grid-cols-2">
        <Panel title="Novos cadastros por dia" description={`Últimos ${periodLabel} · Tendência com consulta dos valores diários`}>
          {m ? <AreaChart key={days} trend="daily" waveLabel="Consultar cadastros por dia" data={m.signups} format={n => `${n} ${n === 1 ? 'cadastro' : 'cadastros'}`} /> : <Skeleton className="h-52 w-full" />}
        </Panel>
        <Panel title="Usuários acumulados" description={`Últimos ${periodLabel} · Curva de tendência e pontos com totais reais`}>
          {m ? <AreaChart key={days} trend="cumulative" waveLabel="Consultar usuários acumulados por dia" data={m.usersCumulative} format={n => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'usuário' : 'usuários'}`} /> : <Skeleton className="h-52 w-full" />}
        </Panel>
        <Panel title="Crescimento do MRR" description="Tendência dos assinantes atuais pela data de ativação. Quem já cancelou não aparece.">
          {m ? <AreaChart key={days} trend="cumulative" waveLabel="Consultar MRR por dia" data={m.mrrSeries} format={brl} /> : <Skeleton className="h-52 w-full" />}
        </Panel>
        <Panel title="Taxa de churn por cancelamento" description={`Tendência acumulada em ${periodLabel} · Assinantes da Cakto ativos no início do período`}>
          {!m ? <Skeleton className="h-52 w-full" /> : m.churn.rate === null ? (
            <p className="py-10 text-center text-sm text-muted-foreground">Sem assinantes ativos identificados no início do período.</p>
          ) : (
            <>
              <div className="mb-2 flex items-baseline gap-3">
                <strong className="text-xl tabular-nums">{pct(m.churn.rate, 2)}</strong>
                <span className="text-xs text-muted-foreground">Cancelamentos na base inicial · {m.churn.cancelled} de {m.churn.initial}</span>
              </div>
              <AreaChart key={days} trend="cumulative" waveLabel="Consultar churn acumulado por dia" data={m.churn.series} format={v => pct(v, 2)} />
            </>
          )}
        </Panel>
        <Panel className="lg:col-span-2" title="Distribuição por plano" description="Usuários cadastrados, exceto quem teve a compra atual reembolsada">
          {m ? (
            <Donut
              centerLabel="usuários" centerValue={String(m.distributionTotal)}
              slices={[
                { label: 'Starter', value: m.starter, className: 'text-amber-500' },
                { label: 'Anual', value: m.enterprise, className: 'text-primary' },
                { label: 'Mensal', value: m.gold, className: 'text-orange-300' },
                { label: 'Em teste', value: m.trial, className: 'text-sky-400' },
                { label: 'Sem plano ativo', value: m.free, className: 'text-muted-foreground/40' },
              ]}
            />
          ) : <Skeleton className="h-40 w-full" />}
        </Panel>
        <Panel title="Pagamentos por resultado" description={`Eventos recebidos nos últimos ${periodLabel}`}>
          {!m ? <Skeleton className="h-40 w-full" /> : m.paymentOutcomes.length === 0 ? (
            <p className="py-10 text-center text-xs font-bold uppercase tracking-widest opacity-40">Nenhum evento no período</p>
          ) : (
            <HBars rows={m.paymentOutcomes.map((o) => ({ label: OUTCOME_LABEL[o.outcome]?.label || o.outcome, value: o.n, className: OUTCOME_LABEL[o.outcome]?.className }))} />
          )}
        </Panel>
        <Panel title={`Pedidos de reembolso por ${m?.refundsBucket ?? 'semana'}`} description={m ? `${m.refundsInPeriod} pedido(s) nos últimos ${periodLabel}` : undefined}>
          {m ? <BarChart data={m.refundsSeries} /> : <Skeleton className="h-52 w-full" />}
        </Panel>
      </div>

      <p className="text-[10px] leading-relaxed text-muted-foreground">
        Vendas reembolsadas ficam fora dos totais de vendas brutas, lançamento e preço normal. O plano Anual entra pelo valor integral nas vendas. No MRR, o Anual entra dividido por 12. Valores não identificados ficam fora das somas. Taxa de reembolso = pedidos de reembolso ÷ ativações de plano no período.
      </p>
    </>
  );
}
