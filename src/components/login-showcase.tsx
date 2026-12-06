import { BarChart3, TrendingUp, MapPin } from 'lucide-react';
import { Brasil3D } from '@/components/brasil-3d';

export function LoginShowcase() {
  return (
    <div aria-hidden={false} className="relative order-first flex flex-col justify-between gap-4 overflow-hidden bg-[#06090b] p-6 text-white sm:p-10 lg:order-none lg:p-12 xl:p-16">
      {/* brilhos */}
      <div className="pointer-events-none absolute -top-32 left-1/2 h-[30rem] w-[30rem] -translate-x-1/2 rounded-full bg-primary/25 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-40 -right-24 h-[28rem] w-[28rem] rounded-full bg-primary/15 blur-[130px]" />
      <div className="login-rise relative z-10 max-w-md">
        <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-white/70 backdrop-blur">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Proova AI · Painel interno
        </p>
        <h2 className="text-2xl sm:text-3xl xl:text-4xl font-black leading-tight tracking-tight">
          Growth, métricas e clientes <span className="text-primary">em um só lugar.</span>
        </h2>
        <p className="mt-2 hidden text-sm text-white/60 sm:block lg:mt-3">Acompanhe o funil, os cadastros e o suporte do Proova AI em todo o Brasil.</p>
      </div>

      {/* mapa 3D */}
      <Brasil3D className="relative z-10 mx-auto my-2 h-72 w-full max-w-[28rem] sm:h-80 lg:my-4 lg:h-auto lg:flex-1 lg:min-h-0" />

      <div className="relative z-10 flex flex-wrap gap-2 text-[11px] lg:gap-3 font-bold text-white/70">
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 backdrop-blur"><BarChart3 className="h-4 w-4 text-primary" /> Funil de growth</span>
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 backdrop-blur"><TrendingUp className="h-4 w-4 text-primary" /> Métricas em tempo real</span>
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 backdrop-blur"><MapPin className="h-4 w-4 text-primary" /> Clientes</span>
      </div>
    </div>
  );
}
