/** "5585999999999" -> "(85) 99999-9999" para exibir. */
export function formatBrWhatsapp(number: string) {
  const d = String(number || '').replace(/\D/g, '').replace(/^55/, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return number;
}

export function whatsappLink(number: string, message?: string) {
  const base = `https://wa.me/${String(number || '').replace(/\D/g, '')}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
