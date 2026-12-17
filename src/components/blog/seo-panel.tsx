'use client';

import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { SeoReport, SeoStatus } from '@/lib/blog-seo';
import { cn } from '@/lib/utils';

const ICON: Record<SeoStatus, { Icon: typeof Info; cls: string }> = {
  ok: { Icon: CheckCircle2, cls: 'text-green-600 dark:text-green-400' },
  warn: { Icon: AlertTriangle, cls: 'text-amber-600 dark:text-amber-400' },
  info: { Icon: Info, cls: 'text-muted-foreground' },
};

/** Lista de recomendações de SEO. Só orienta: nunca bloqueia salvar ou publicar. */
export function SeoPanel({ report }: { report: SeoReport }) {
  const pct = report.total ? Math.round((report.passed / report.total) * 100) : 0;
  const tone = pct >= 80 ? 'bg-green-600' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500';
  return (
    <section aria-label="Análise de SEO" className="space-y-3 rounded-xl border bg-muted/30 p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[10px] font-black uppercase tracking-widest">Análise de SEO</h3>
        <span className="text-xs font-bold" data-testid="seo-score">{report.passed} de {report.total}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Pontuação de SEO">
        <div className={cn('h-full rounded-full transition-all', tone)} style={{ width: `${pct}%` }} />
      </div>
      <ul className="space-y-2">
        {report.checks.map((c) => {
          const { Icon, cls } = ICON[c.status];
          return (
            <li key={c.id} data-check={c.id} data-status={c.status} className="flex gap-2 text-xs">
              <Icon className={cn('mt-0.5 h-3.5 w-3.5 shrink-0', cls)} aria-hidden />
              <span><span className="font-bold">{c.label}.</span> <span className="text-muted-foreground">{c.detail}</span></span>
            </li>
          );
        })}
      </ul>
      <p className="text-[11px] text-muted-foreground">São recomendações: não impedem salvar nem publicar.</p>
    </section>
  );
}
