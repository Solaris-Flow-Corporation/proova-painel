import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-lg font-bold">Página não encontrada ou sessão expirada</p>
      <Link href="/login" className="text-sm font-bold text-primary underline">Entrar no painel</Link>
    </main>
  );
}
