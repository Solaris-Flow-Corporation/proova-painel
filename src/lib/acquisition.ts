import { sale, type Payment } from './billing';

const labels = new Map([
  ['ig', 'Instagram'], ['instagram', 'Instagram'], ['whatsapp', 'WhatsApp'],
  ['youtube', 'YouTube'], ['tiktok', 'TikTok'], ['facebook', 'Facebook'],
  ['direto', 'Direto'], ['busca', 'Busca'], ['pp', 'Página pública'],
]);

function field(value: unknown) {
  return typeof value === 'string' ? value.trim().slice(0, 48) : '';
}

export function acquisition(value: unknown) {
  const a = (value || {}) as Record<string, unknown>;
  const raw = field(a.source).toLowerCase();
  const source = labels.get(raw) || raw || 'Sem origem';
  const medium = field(a.medium);
  const campaign = field(a.campaign);
  const q = a.qr as Record<string, unknown> | undefined;
  const qr = q && typeof q === 'object' ? { generated:q.generated===true, downloaded:q.downloaded===true, downloadDay:field(q.downloadDay) } : null;
  const tool = qr ? [
    a.landing === '/gerador-qr-code-google' ? 'Entrada pelo gerador' : 'Visitou o gerador',
    qr.generated ? 'Gerou QR' : '', qr.downloaded ? 'Clicou em baixar' : '',
  ].filter(Boolean).join(' · ') : '';
  const details = [tool, medium, campaign, field(a.content), field(a.term)].filter(Boolean).join(' · ');
  return { qr, source, medium, campaign, details, label: [source, details].filter(Boolean).join(' · ') };
}

// A coorte conta pessoas que já converteram, inclusive após o cancelamento.
// Um reenvio do webhook, uma renovação ou troca de plano não soma outra conta.
export function convertedUsers(events: Payment[]) {
  const ids = new Set<string>();
  for (const event of events) {
    if (event.externalId && event.externalId !== 'unknown' && sale(event) &&
        (event.outcome === 'activated' || event.outcome === 'claimed')) ids.add(event.externalId);
  }
  return ids;
}
