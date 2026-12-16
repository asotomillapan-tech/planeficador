import React from 'react';
import { Check, Lock, ShieldCheck } from 'lucide-react';

interface UpgradeGateProps {
  featureTitle: string;
  description: string;
  requiredTier: 'plus' | 'coach' | 'pro';
  highlights: string[];
  isAdmin?: boolean;
  onOpenPricing: () => void;
  onOpenAdminPanel?: () => void;
}

export const UpgradeGate: React.FC<UpgradeGateProps> = ({
  featureTitle,
  description,
  requiredTier,
  highlights,
  isAdmin = false,
  onOpenPricing,
  onOpenAdminPanel,
}) => {
  const isPro = requiredTier === 'pro';
  const isCoach = requiredTier === 'coach';
  const tierLabel = isPro ? 'PRO' : isCoach ? 'ENTRENADOR o PRO' : 'PLUS';

  return (
    <section
      aria-label={`${featureTitle} requiere plan ${tierLabel}`}
      className="mx-auto max-w-2xl rounded-[32px] border border-[#ECEEF2] bg-white p-7 sm:p-10 shadow-[0_6px_30px_rgba(17,18,20,0.04)]"
    >
      <div className="flex items-center gap-3">
        <span
          className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
            isPro
              ? 'bg-[#111214] text-[#E8EE63]'
              : isCoach
              ? 'bg-[#E8EE63] text-[#111214]'
              : 'bg-[#9884F4] text-white'
          }`}
        >
          <Lock className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="font-mono text-[11px] font-semibold text-[#6B7280]">
            Disponible en Plan {tierLabel}
          </p>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#111214]">
            {featureTitle}
          </h2>
        </div>
      </div>

      <p className="mt-4 text-sm leading-relaxed text-[#525866]">{description}</p>

      <ul className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {highlights.map((item) => (
          <li
            key={item}
            className="flex items-start gap-2 rounded-2xl bg-[#F6F7F9] px-3.5 py-2.5 text-xs font-medium text-[#111214]"
          >
            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#111214]" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>

      <div className="mt-6 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenPricing}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#111214] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#24262C]"
        >
          <span>Suscribirme o ver planes</span>
        </button>

        {isAdmin && onOpenAdminPanel && (
          <button
            type="button"
            onClick={onOpenAdminPanel}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#E8EE63] px-5 py-2.5 text-xs font-bold text-[#111214] hover:bg-[#E1E853]"
          >
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Panel Admin y Keys</span>
          </button>
        )}
      </div>

      <p className="mt-4 text-[11px] text-[#8E929B]">
        Beta cerrada · Mensual: Plus $2.990 · Entrenador $3.490 · Pro $5.490/mes · Packs especiales de 3 meses disponibles vía Mercado Pago, transferencia o código promocional.
      </p>
    </section>
  );
};
