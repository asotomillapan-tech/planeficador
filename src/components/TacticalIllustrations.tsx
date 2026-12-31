import React from 'react';

interface CourtLinesBackdropProps {
  variant?: 'dark' | 'light' | 'volt';
  className?: string;
}

/**
 * Subtle geometric architectural sports-court & running-track linework
 * strictly adhering to the official PlanEFIcador palette.
 */
export const CourtLinesBackdrop: React.FC<CourtLinesBackdropProps> = ({
  variant = 'dark',
  className = '',
}) => {
  const stroke =
    variant === 'dark'
      ? 'rgba(255,255,255,0.08)'
      : variant === 'volt'
      ? 'rgba(15,15,15,0.10)'
      : 'rgba(15,15,15,0.06)';
  const accent = variant === 'dark' ? '#C7FF2E' : '#0F0F0F';

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 600 320"
      fill="none"
      preserveAspectRatio="xMidYMid slice"
      className={`pointer-events-none select-none ${className}`}
    >
      {/* Athletics lanes curving gently */}
      <path d="M-40 270 H 320 C 440 270 500 195 500 90 V -30" stroke={stroke} strokeWidth="1.5" />
      <path d="M-40 294 H 324 C 458 294 524 208 524 90 V -30" stroke={stroke} strokeWidth="1.5" />
      <path d="M-40 318 H 328 C 476 318 548 221 548 90 V -30" stroke={stroke} strokeWidth="1.5" />
      {/* Center court circle + half-line */}
      <circle cx="485" cy="225" r="56" stroke={stroke} strokeWidth="1.5" />
      <circle cx="485" cy="225" r="6" fill={accent} fillOpacity={variant === 'dark' ? '0.45' : '0.18'} />
      <line x1="415" y1="225" x2="555" y2="225" stroke={stroke} strokeWidth="1.25" strokeDasharray="4 6" />
    </svg>
  );
};

interface TacticalBoardIllustrationProps {
  variant?: 'collab' | 'plans' | 'feed';
  className?: string;
}

/**
 * Custom "Pizarra Táctica" vector illustration for empty states:
 * clean monochrome geometry (#0F0F0F / #2E2E2E) + a single Electric Volt (#C7FF2E) focal accent.
 */
export const TacticalBoardIllustration: React.FC<TacticalBoardIllustrationProps> = ({
  variant = 'collab',
  className = 'w-28 h-20',
}) => {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 140 96"
      fill="none"
      className={className}
    >
      {/* Tactical court clipboard frame */}
      <rect x="10" y="10" width="120" height="76" rx="16" fill="#0F0F0F" />
      <rect x="16" y="16" width="108" height="64" rx="11" stroke="#2E2E2E" strokeWidth="1.5" />
      {/* Court center line & circle */}
      <line x1="70" y1="16" x2="70" y2="80" stroke="#2E2E2E" strokeWidth="1.5" />
      <circle cx="70" cy="48" r="14" stroke="#2E2E2E" strokeWidth="1.5" />
      {/* Penalty/key arcs */}
      <path d="M16 34 H 30 C 36 34 40 40 40 48 C 40 56 36 62 30 62 H 16" stroke="#2E2E2E" strokeWidth="1.5" />
      <path d="M124 34 H 110 C 104 34 100 40 100 48 C 100 56 104 62 110 62 H 124" stroke="#2E2E2E" strokeWidth="1.5" />

      {variant === 'collab' && (
        <>
          {/* Two players + tactical Volt pass vector */}
          <circle cx="38" cy="36" r="5" fill="#FFFFFF" />
          <circle cx="102" cy="60" r="5" fill="#C7FF2E" />
          <circle cx="98" cy="32" r="4" stroke="#FFFFFF" strokeWidth="1.8" />
          <path
            d="M45 38 C 64 40, 78 46, 94 56"
            stroke="#C7FF2E"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeDasharray="4 4"
          />
          <path d="M90 50 L 96 57 L 87 58" stroke="#C7FF2E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}

      {variant === 'plans' && (
        <>
          {/* 3-phase drill circuit stations */}
          <rect x="28" y="28" width="16" height="16" rx="5" fill="#C7FF2E" />
          <rect x="62" y="40" width="16" height="16" rx="5" fill="#FFFFFF" />
          <rect x="96" y="28" width="16" height="16" rx="5" stroke="#C7FF2E" strokeWidth="2" />
          <path d="M46 38 L 60 46 M 80 46 L 94 38" stroke="#C7FF2E" strokeWidth="2" strokeLinecap="round" />
        </>
      )}

      {variant === 'feed' && (
        <>
          {/* Community playbook pulse nodes */}
          <circle cx="42" cy="48" r="6" fill="#FFFFFF" />
          <circle cx="70" cy="34" r="7" fill="#C7FF2E" />
          <circle cx="98" cy="52" r="6" fill="#FFFFFF" />
          <path d="M48 45 L 63 37 M 77 37 L 92 48" stroke="#C7FF2E" strokeWidth="2" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
};

interface OACoverageRingProps {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
  className?: string;
}

/**
 * Clean sports-telemetry circular progress ring for OA curricular coverage.
 */
export const OACoverageRing: React.FC<OACoverageRingProps> = ({
  percentage,
  size = 64,
  strokeWidth = 6,
  label,
  className = '',
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percentage)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: size, height: size }}
      aria-label={label ?? `${clamped}% completado`}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.14"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#C7FF2E"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
        />
      </svg>
      <span className="absolute font-mono text-xs font-bold tabular-nums">
        {clamped}%
      </span>
    </div>
  );
};
