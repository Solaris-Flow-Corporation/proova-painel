/**
 * Lista de e-mails que podem entrar no painel (variável ALLOWED_EMAILS, separada por vírgula, espaço ou quebra de linha).
 * Sem a variável, ninguém entra (falha fechada). Para tirar alguém: remova da lista e faça um novo deploy.
 */
export function allowedEmails(): string[] {
  return (process.env.ALLOWED_EMAILS || '')
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowedEmail(email: string | null | undefined): boolean {
  const e = (email || '').trim().toLowerCase();
  return !!e && allowedEmails().includes(e);
}
