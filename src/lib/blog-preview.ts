import { marked } from 'marked';
import DOMPurify from 'dompurify';

/**
 * Prévia do artigo no navegador. Segue as mesmas regras do gerador do blog: sem scripts, links só http(s)/mailto,
 * imagens só https, "# Título" vira "## Título" (o <h1> da página é o título do artigo) e ">" vira bloco de destaque.
 * A prévia é aproximada: o blog aplica o visual dele sobre o mesmo conteúdo.
 */
export type Preview = { html: string; toc: { id: string; text: string }[]; minutes: number };

const EMPTY: Preview = { html: '', toc: [], minutes: 1 };

const ALLOWED_TAGS = ['h2', 'h3', 'h4', 'p', 'br', 'hr', 'strong', 'em', 'b', 'i', 'u', 's', 'code', 'pre', 'blockquote', 'ul', 'ol', 'li', 'a', 'img', 'table', 'thead', 'tbody', 'tr', 'th', 'td'];

const slugify = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'secao';

let hooked = false;
/** O blog só aceita imagens https; a prévia descarta as demais (em vez de mostrar uma imagem que some depois). */
function ensureImageHook() {
  if (hooked) return;
  hooked = true;
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.nodeName === 'IMG' && !/^https:/i.test(node.getAttribute('src') || '')) node.parentNode?.removeChild(node);
  });
}

export function renderPreview(markdown: string): Preview {
  // No servidor (SSR) não há DOM para sanitizar: nunca devolve HTML sem filtrar.
  if (typeof window === 'undefined' || !DOMPurify.isSupported || !markdown.trim()) return EMPTY;
  ensureImageHook();
  const raw = marked.parse(markdown, { gfm: true, async: false }) as string;
  let html = DOMPurify.sanitize(raw.replace(/<(\/?)h1>/g, '<$1h2>'), {
    ALLOWED_TAGS,
    ALLOWED_ATTR: ['href', 'title', 'src', 'alt', 'align'],
    // Mesma regra padrão do DOMPurify (aceita links relativos e âncoras), mas só com http(s) e mailto.
    ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
  });
  const used = new Set<string>();
  const toc: Preview['toc'] = [];
  html = html.replace(/<(h[23])>([\s\S]*?)<\/\1>/g, (_m, tag: string, inner: string) => {
    const text = inner.replace(/<[^>]+>/g, '').trim();
    let id = slugify(inner), n = 2;
    while (used.has(id)) id = `${slugify(inner)}-${n++}`;
    used.add(id);
    if (tag === 'h2') toc.push({ id, text });
    return `<${tag} id="${id}">${inner}</${tag}>`;
  });
  html = html.replace(/<blockquote>/g, '<div class="highlight-quote">').replace(/<\/blockquote>/g, '</div>');
  const words = html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
  return { html, toc, minutes: Math.max(1, Math.ceil(words / 200)) };
}
