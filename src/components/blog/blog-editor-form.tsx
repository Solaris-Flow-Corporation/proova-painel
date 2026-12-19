'use client';

import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Bold, ExternalLink, Heading2, Italic, Link2, List, ListOrdered, Loader2, Quote, Rocket, Save, Table2, ChevronDown, Trash2, EyeOff, Eye, PencilLine } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { BLOG_TEMPLATES, templateById } from '@/lib/blog-templates';
import { TABLE_COLUMNS, TABLE_ROWS, TABLE_TEMPLATES, buildTable } from '@/lib/blog-tables';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { KEYWORD_LIMITS, LIMITS, postUrl, slugify, validatePost } from '@/lib/blog-posts';
import { analyzeSeo } from '@/lib/blog-seo';
import { KeywordChips } from '@/components/blog/keyword-chips';
import { SeoPanel } from '@/components/blog/seo-panel';
import { renderPreview } from '@/lib/blog-preview';
import { cn } from '@/lib/utils';

export type EditorValues = { slug: string; title: string; description: string; category: string; template: string; contentMarkdown: string; focusKeyword: string; secondaryKeywords: string[] };
export type EditorStatus = 'new' | 'draft' | 'published';
type Busy = null | 'draft' | 'publish' | 'unpublish' | 'delete';

type Props = {
  mode: 'create' | 'edit';
  status: EditorStatus;
  /** Último estado salvo no banco; serve para saber se há alterações não salvas. */
  initial: EditorValues;
  /** Salva. Deve lançar erro (com .message e opcional .details) se falhar. */
  onSubmit: (values: EditorValues, publish: boolean) => Promise<void>;
  onDelete?: () => Promise<void>;
};

export function BlogEditorForm({ mode, status, initial, onSubmit, onDelete }: Props) {
  const [values, setValues] = useState<EditorValues>(initial);
  const [slugTouched, setSlugTouched] = useState(mode === 'edit');
  const [busy, setBusy] = useState<Busy>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [view, setView] = useState<'write' | 'preview'>('write');
  const [tableRows, setTableRows] = useState('3');
  const [mounted, setMounted] = useState(false);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  const set = <K extends keyof EditorValues>(k: K, v: EditorValues[K]) => setValues((p) => ({ ...p, [k]: v }));
  const dirty = useMemo(() => JSON.stringify(values) !== JSON.stringify(initial), [values, initial]);

  // Evita perder texto ao fechar a aba ou recarregar.
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const onTitle = (title: string) => setValues((p) => ({ ...p, title, slug: slugTouched ? p.slug : slugify(title) }));

  const tpl = templateById(values.template);
  const deferred = useDeferredValue(values.contentMarkdown);
  const preview = useMemo(() => (mounted ? renderPreview(deferred) : null), [mounted, deferred]);
  const seo = useMemo(
    () => analyzeSeo({ focusKeyword: values.focusKeyword, secondaryKeywords: values.secondaryKeywords, title: values.title, slug: values.slug, description: values.description, markdown: deferred }),
    [values.focusKeyword, values.secondaryKeywords, values.title, values.slug, values.description, deferred],
  );

  /* ---------- barra de formatação ---------- */
  const edit = (fn: (value: string, s: number, e: number) => { text: string; from: number; to: number }) => {
    const el = taRef.current; if (!el) return;
    const r = fn(el.value, el.selectionStart, el.selectionEnd);
    set('contentMarkdown', r.text);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(r.from, r.to); });
  };
  const wrap = (before: string, after: string, placeholder: string) => edit((v, s, e) => {
    const sel = v.slice(s, e) || placeholder;
    return { text: v.slice(0, s) + before + sel + after + v.slice(e), from: s + before.length, to: s + before.length + sel.length };
  });
  const prefixLines = (prefix: (i: number) => string, placeholder: string) => edit((v, s, e) => {
    const start = v.lastIndexOf('\n', s - 1) + 1;
    const endIdx = v.indexOf('\n', e); const end = endIdx === -1 ? v.length : endIdx;
    const block = (v.slice(start, end) || placeholder).split('\n').map((l, i) => prefix(i) + l).join('\n');
    return { text: v.slice(0, start) + block + v.slice(end), from: start, to: start + block.length };
  });
  /** Insere a tabela no cursor, sempre separada do texto por linhas em branco (exigência do Markdown). */
  const insertTable = (table: string) => edit((v, s0, e0) => {
    const before = v.slice(0, s0); const after = v.slice(e0);
    const pre = before === '' ? '' : before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
    const post = after.startsWith('\n\n') ? '' : after.startsWith('\n') ? '\n' : after === '' ? '\n' : '\n\n';
    const text = before + pre + table + post + after;
    const from = before.length + pre.length;
    return { text, from, to: from + table.length };
  });

  const tools = [
    { label: 'Título de seção', icon: Heading2, run: () => prefixLines(() => '## ', 'Título da seção') },
    { label: 'Negrito', icon: Bold, run: () => wrap('**', '**', 'texto em negrito') },
    { label: 'Itálico', icon: Italic, run: () => wrap('*', '*', 'texto em itálico') },
    { label: 'Lista', icon: List, run: () => prefixLines(() => '- ', 'item da lista') },
    { label: 'Lista numerada', icon: ListOrdered, run: () => prefixLines((i) => `${i + 1}. `, 'item da lista') },
    { label: 'Link', icon: Link2, run: () => wrap('[', '](https://)', 'texto do link') },
    { label: 'Destaque (citação)', icon: Quote, run: () => prefixLines(() => '> ', 'Frase em destaque') },
  ];

  /* ---------- ações ---------- */
  const submit = async (publish: boolean, kind: Exclude<Busy, null | 'delete'>) => {
    const problems = validatePost({ ...values, publish });
    if (problems.length) { setErrors(problems); errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    setErrors([]); setBusy(kind);
    try { await onSubmit(values, publish); }
    catch (e: any) { setErrors(e?.details?.length ? e.details : [e?.message || 'Não foi possível salvar.']); errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    finally { setBusy(null); }
  };
  const remove = async () => {
    if (!onDelete) return;
    const msg = status === 'published'
      ? 'Excluir este artigo? Ele sai do blog e não dá para desfazer.'
      : 'Excluir este rascunho? Não dá para desfazer.';
    if (!window.confirm(msg)) return;
    setBusy('delete');
    try { await onDelete(); } catch (e: any) { setErrors([e?.message || 'Não foi possível excluir.']); setBusy(null); }
  };

  const descLen = values.description.length;
  const descTone = descLen === 0 ? 'text-muted-foreground' : descLen < 120 ? 'text-amber-600 dark:text-amber-400' : descLen <= 160 ? 'text-green-600 dark:text-green-400' : descLen <= LIMITS.description ? 'text-amber-600 dark:text-amber-400' : 'text-red-700 dark:text-red-300';
  const disabled = busy !== null;
  const isPub = status === 'published';

  return (
    <div className="space-y-5">
      {/* Abas só no celular/tablet; no desktop as duas colunas aparecem juntas */}
      <div className="flex rounded-xl border bg-muted/40 p-1 lg:hidden" role="tablist" aria-label="Alternar entre escrever e prévia">
        {([['write', 'Escrever', PencilLine], ['preview', 'Prévia', Eye]] as const).map(([id, label, Icon]) => (
          <button key={id} type="button" role="tab" aria-selected={view === id} onClick={() => setView(id)}
            className={cn('flex flex-1 items-center justify-center gap-2 rounded-lg py-2 text-xs font-black uppercase tracking-widest transition-colors', view === id ? 'bg-background text-primary shadow-sm' : 'text-muted-foreground')}>
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        {/* ============ Escrever ============ */}
        <div className={cn('min-w-0 space-y-5', view === 'write' ? 'block' : 'hidden lg:block')}>
          <div className="space-y-4 rounded-[1.5rem] border bg-card p-5 shadow-sm">
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <Label htmlFor="blog-title" className="text-[10px] font-black uppercase tracking-widest">Título</Label>
                <span className={cn('text-[11px]', values.title.length > 60 ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground')}>{values.title.length}/{LIMITS.title} · ideal até 60</span>
              </div>
              <Input id="blog-title" value={values.title} onChange={(e) => onTitle(e.target.value)} placeholder="Ex.: Como pedir avaliações no Google sem parecer insistente" maxLength={LIMITS.title} disabled={disabled} className="h-11 rounded-xl text-base font-semibold" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="blog-slug" className="text-[10px] font-black uppercase tracking-widest">Endereço (slug)</Label>
              <Input id="blog-slug" value={values.slug} onChange={(e) => { const v = slugify(e.target.value); setSlugTouched(v !== ''); setValues((p) => ({ ...p, slug: v !== '' ? v : slugify(p.title) })); }} readOnly={mode === 'edit'} disabled={disabled}
                placeholder="como-pedir-avaliacoes" className={cn('h-10 rounded-xl font-mono text-sm', mode === 'edit' && 'bg-muted/50 text-muted-foreground')} />
              <p className="break-all text-[11px] text-muted-foreground">
                {mode === 'edit' ? 'O endereço não muda depois de criado. ' : ''}
                {values.slug ? postUrl(values.slug) : 'O endereço é gerado a partir do título.'}
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <Label htmlFor="blog-desc" className="text-[10px] font-black uppercase tracking-widest">Descrição (aparece no Google e no card)</Label>
                <span className={cn('whitespace-nowrap text-[11px] font-medium', descTone)}>{descLen}/{LIMITS.description} · ideal 120–160</span>
              </div>
              <Textarea id="blog-desc" value={values.description} onChange={(e) => set('description', e.target.value)} rows={2} maxLength={LIMITS.description} disabled={disabled} className="min-h-[64px] rounded-xl" placeholder="Um resumo curto que convença a pessoa a clicar." />
            </div>

            <div className="space-y-2">
              <Label htmlFor="blog-cat" className="text-[10px] font-black uppercase tracking-widest">Categoria (opcional)</Label>
              <Input id="blog-cat" value={values.category} onChange={(e) => set('category', e.target.value)} maxLength={LIMITS.category} disabled={disabled} className="h-10 rounded-xl" placeholder={`Se vazio, usa "${tpl.label}"`} />
            </div>
          </div>

          <div className="space-y-4 rounded-[1.5rem] border bg-card p-5 shadow-sm">
            <div className="space-y-2">
              <div className="flex items-baseline justify-between">
                <Label htmlFor="blog-focus" className="text-[10px] font-black uppercase tracking-widest">Palavra-chave principal</Label>
                <span className="text-[11px] text-muted-foreground">{values.focusKeyword.length}/{KEYWORD_LIMITS.main}</span>
              </div>
              <Input id="blog-focus" value={values.focusKeyword} onChange={(e) => set('focusKeyword', e.target.value)} maxLength={KEYWORD_LIMITS.main} disabled={disabled} className="h-10 rounded-xl" placeholder="A expressão que as pessoas pesquisariam. Ex.: avaliações no Google" />
            </div>
            <KeywordChips value={values.secondaryKeywords} onChange={(v) => set('secondaryKeywords', v)} focusKeyword={values.focusKeyword} disabled={disabled} />
            <SeoPanel report={seo} />
          </div>

          <div className="space-y-3 rounded-[1.5rem] border bg-card p-5 shadow-sm">
            <Label className="text-[10px] font-black uppercase tracking-widest">Template</Label>
            <div role="radiogroup" aria-label="Template do artigo" className="grid gap-2 sm:grid-cols-2">
              {BLOG_TEMPLATES.map((t) => {
                const active = values.template === t.id;
                return (
                  <button key={t.id} type="button" role="radio" aria-checked={active} disabled={disabled} onClick={() => set('template', t.id)}
                    className={cn('rounded-xl border p-3 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', active ? 'border-primary bg-primary/10 ring-1 ring-primary' : 'hover:border-primary/40 hover:bg-muted/40')}>
                    <span className={cn('block text-xs font-black uppercase tracking-wide', active && 'text-primary')}>{t.label}</span>
                    <span className="mt-1 block text-[11px] leading-snug text-muted-foreground">{t.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 rounded-[1.5rem] border bg-card p-5 shadow-sm">
            <div className="flex items-baseline justify-between">
              <Label htmlFor="blog-content" className="text-[10px] font-black uppercase tracking-widest">Texto do artigo</Label>
              <span className="text-[11px] text-muted-foreground">~{preview?.minutes ?? 1} min de leitura</span>
            </div>
            <div className="flex flex-wrap gap-1" role="toolbar" aria-label="Formatação">
              {tools.map((t) => (
                <Button key={t.label} type="button" variant="outline" size="icon" title={t.label} aria-label={t.label} disabled={disabled} onClick={t.run} className="h-9 w-9 rounded-lg">
                  <t.icon className="h-4 w-4" />
                </Button>
              ))}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="outline" disabled={disabled} title="Inserir tabela" aria-label="Inserir tabela" className="h-9 gap-1 rounded-lg px-2.5">
                    <Table2 className="h-4 w-4" /><ChevronDown className="h-3 w-3 opacity-60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-72 max-h-[70dvh] overflow-y-auto">
                  <DropdownMenuLabel className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Linhas de exemplo</DropdownMenuLabel>
                  <DropdownMenuRadioGroup value={tableRows} onValueChange={setTableRows}>
                    <div className="flex gap-1 px-1 pb-1">
                      {TABLE_ROWS.map((n) => (
                        <DropdownMenuRadioItem key={n} value={String(n)} onSelect={(e) => e.preventDefault()} className="flex-1 justify-center rounded-md border pl-2 text-xs font-bold data-[state=checked]:border-primary data-[state=checked]:bg-primary/10 [&>span:first-child]:hidden">{n}</DropdownMenuRadioItem>
                      ))}
                    </div>
                  </DropdownMenuRadioGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Tamanho</DropdownMenuLabel>
                  {TABLE_COLUMNS.map((c) => (
                    <DropdownMenuItem key={c} onSelect={() => insertTable(buildTable(c, Number(tableRows)))} className="text-sm font-semibold">
                      Tabela de {c} colunas
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Modelos prontos</DropdownMenuLabel>
                  {TABLE_TEMPLATES.map((t) => (
                    <DropdownMenuItem key={t.id} onSelect={() => insertTable(t.build())} className="flex-col items-start gap-0">
                      <span className="text-sm font-semibold">{t.label}</span>
                      <span className="text-[11px] text-muted-foreground">{t.hint}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <Textarea id="blog-content" ref={taRef} value={values.contentMarkdown} onChange={(e) => set('contentMarkdown', e.target.value)} disabled={disabled}
              className="min-h-[420px] rounded-xl font-mono text-[13px] leading-relaxed" spellCheck
              placeholder={'Escreva aqui. Use ## para títulos de seção, **negrito**, listas e > para destaques.\n\nO sumário é montado sozinho a partir dos títulos "##".'} />
            <p className="text-[11px] text-muted-foreground">Dica: cada <code className="rounded bg-muted px-1">##</code> vira um item do sumário. Não precisa repetir o título do artigo aqui. Escreva títulos e subtítulos em formato de frase: só a primeira letra maiúscula, exceto nomes próprios. Tabelas: cada linha começa e termina com <code className="rounded bg-muted px-1">|</code>; para mais uma linha ou coluna, copie e ajuste.</p>
          </div>
        </div>

        {/* ============ Prévia ============ */}
        <div className={cn('min-w-0 lg:sticky lg:top-32', view === 'preview' ? 'block' : 'hidden lg:block')}>
          {/* No desktop o cartão tem altura máxima e só o conteúdo rola (o cabeçalho "Prévia" fica parado); no celular a página rola normalmente. */}
          <div className="flex flex-col rounded-[1.5rem] border bg-card shadow-sm lg:max-h-[calc(100vh-14rem)] lg:overflow-hidden">
            <div className="flex shrink-0 items-center justify-between border-b px-5 py-3 md:px-7">
              <Badge variant="secondary" className="bg-primary/10 text-[10px] font-black uppercase tracking-widest text-primary">Prévia</Badge>
              <span className="text-[11px] text-muted-foreground">aproximada · o blog aplica o visual dele</span>
            </div>
            <div
              role="region" tabIndex={0} aria-label="Prévia do artigo. Role para ler o texto todo."
              className="blog-preview-scroll min-h-0 p-5 md:p-7 lg:flex-1 lg:overflow-y-auto lg:overflow-x-hidden lg:overscroll-contain"
            >
            <p className="text-xs font-bold text-primary">{values.category.trim() || tpl.label} • {preview?.minutes ?? 1} min de leitura</p>
            <h2 className="mt-2 text-2xl font-bold leading-tight tracking-tight">{values.title.trim() || 'Título do artigo'}</h2>

            {preview && preview.html ? (
              <>
                {tpl.toc && preview.toc.length >= 3 && (
                  <nav className="my-5 rounded-2xl border bg-muted/40 p-4">
                    <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-primary">Neste artigo:</p>
                    <ul className="space-y-1 text-sm">{preview.toc.map((x, i) => <li key={x.id}>{i + 1}. {x.text}</li>)}</ul>
                  </nav>
                )}
                <div className="blog-preview mt-4" dangerouslySetInnerHTML={{ __html: preview.html }} />
              </>
            ) : (
              <p className="mt-6 rounded-xl border-2 border-dashed p-8 text-center text-sm text-muted-foreground">Comece a escrever para ver a prévia aqui.</p>
            )}

            {(values.focusKeyword.trim() || values.secondaryKeywords.length > 0) && (
              <ul aria-label="Assuntos deste artigo" className="mt-8 flex flex-wrap gap-2">
                {[values.focusKeyword.trim(), ...values.secondaryKeywords].filter(Boolean).map((k, i) => (
                  <li key={k} className={cn('rounded-full border px-3 py-1 text-xs font-bold', i === 0 && values.focusKeyword.trim() ? 'border-primary/45 bg-primary/10 text-[hsl(17,90%,34%)] dark:text-primary' : 'text-muted-foreground')}>{k}</li>
                ))}
              </ul>
            )}
            </div>
          </div>
        </div>
      </div>

      {errors.length > 0 && (
        <div ref={errorRef} role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-red-700 dark:text-red-300">
          <p className="font-bold">{errors.length > 1 ? 'Corrija estes pontos:' : 'Não foi possível salvar:'}</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}

      {/* Barra de ações fixa no rodapé */}
      <div className="sticky bottom-0 z-30 -mx-4 border-t bg-background/95 px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3">
          <div className="mr-auto flex items-center gap-2 text-xs">
            {isPub && <Badge className="bg-green-600/15 text-[10px] font-black uppercase tracking-widest text-green-700 hover:bg-green-600/15 dark:text-green-400">Publicado</Badge>}
            {status === 'draft' && <Badge variant="secondary" className="text-[10px] font-black uppercase tracking-widest">Rascunho</Badge>}
            <span className={cn('font-medium', dirty ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground')}>{dirty ? 'Alterações não salvas' : mode === 'edit' ? 'Tudo salvo' : ''}</span>
            {isPub && values.slug && (
              <a href={postUrl(values.slug)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-primary hover:underline">
                Ver no blog <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          {mode === 'edit' && onDelete && (
            <Button type="button" variant="ghost" onClick={remove} disabled={disabled} className="rounded-xl text-red-700 dark:text-red-300 hover:bg-destructive/10 hover:text-red-700 dark:hover:text-red-300">
              {busy === 'delete' ? <Loader2 className="animate-spin" /> : <Trash2 />} <span className="hidden sm:inline">Excluir</span>
            </Button>
          )}
          {isPub ? (
            <Button type="button" variant="outline" onClick={() => submit(false, 'unpublish')} disabled={disabled} className="rounded-xl">
              {busy === 'unpublish' ? <Loader2 className="animate-spin" /> : <EyeOff />} Despublicar
            </Button>
          ) : (
            <Button type="button" variant="outline" onClick={() => submit(false, 'draft')} disabled={disabled} className="rounded-xl">
              {busy === 'draft' ? <Loader2 className="animate-spin" /> : <Save />} Salvar rascunho
            </Button>
          )}
          <Button type="button" onClick={() => submit(true, 'publish')} disabled={disabled} className="rounded-xl font-bold">
            {busy === 'publish' ? <Loader2 className="animate-spin" /> : <Rocket />} {isPub ? 'Atualizar publicação' : 'Publicar'}
          </Button>
        </div>
      </div>
    </div>
  );
}
