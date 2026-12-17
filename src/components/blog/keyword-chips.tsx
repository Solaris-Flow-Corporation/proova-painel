'use client';

import { useId, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { KEYWORD_LIMITS, normalizeKeywords } from '@/lib/blog-posts';
import { cn } from '@/lib/utils';

type Props = {
  value: string[];
  onChange: (next: string[]) => void;
  /** palavra-chave principal: não pode se repetir entre as secundárias */
  focusKeyword: string;
  disabled?: boolean;
};

/** Campo de palavras-chave secundárias: Enter, vírgula ou ponto e vírgula adicionam; Backspace remove a última. */
export function KeywordChips({ value, onChange, focusKeyword, disabled }: Props) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [notice, setNotice] = useState('');

  const commit = (raw: string) => {
    const typed = raw.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
    setText('');
    if (!typed.length) return;
    const next = normalizeKeywords(focusKeyword, [...value, ...typed]).secondaryKeywords;
    const added = next.length - value.length;
    if (added <= 0) setNotice(value.length >= KEYWORD_LIMITS.count ? `O máximo é ${KEYWORD_LIMITS.count} palavras secundárias.` : 'Essa palavra-chave já está na lista.');
    else if (typed.length > added) setNotice(next.length >= KEYWORD_LIMITS.count ? `O máximo é ${KEYWORD_LIMITS.count} palavras secundárias.` : 'Repetidas foram ignoradas.');
    else setNotice('');
    onChange(next);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <Label htmlFor={id} className="text-[10px] font-black uppercase tracking-widest">Palavras-chave secundárias</Label>
        <span className="text-[11px] text-muted-foreground">{value.length}/{KEYWORD_LIMITS.count}</span>
      </div>
      <div
        onClick={() => inputRef.current?.focus()}
        className={cn('flex min-h-[44px] flex-wrap items-center gap-1.5 rounded-xl border bg-background px-2.5 py-2 focus-within:ring-2 focus-within:ring-ring', disabled && 'opacity-60')}
      >
        {value.map((k) => (
          <span key={k} className="inline-flex items-center gap-1 rounded-full border bg-muted/60 py-0.5 pl-2.5 pr-1 text-xs font-bold">
            {k}
            <button type="button" aria-label={`Remover ${k}`} disabled={disabled} onClick={(e) => { e.stopPropagation(); onChange(value.filter((x) => x !== k)); setNotice(''); }}
              className="rounded-full p-0.5 text-muted-foreground hover:bg-destructive/15 hover:text-red-700 dark:hover:text-red-300">
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          id={id} ref={inputRef} value={text} disabled={disabled} maxLength={KEYWORD_LIMITS.secondary * 4}
          onChange={(e) => (/[,;\n]/.test(e.target.value) ? commit(e.target.value) : setText(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); commit(text); }
            else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
          }}
          onBlur={() => commit(text)}
          placeholder={value.length ? '' : 'Digite e aperte Enter ou vírgula'}
          className="min-w-[10rem] flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      <p className="text-[11px] text-muted-foreground" aria-live="polite">{notice || 'Variações e assuntos relacionados. Ex.: "Google Maps", "QR Code".'}</p>
    </div>
  );
}
