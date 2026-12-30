import { useId } from "react";

/** Os dois ingressos com o T: o símbolo do Tixio. O mesmo desenho está em src/app/icon.svg. */
/** `onBrand`: versão branca, para ficar direto sobre a barra laranja. */
export function TixioMark({ size = 32, onBrand = false }: { size?: number; onBrand?: boolean }) {
  const id = useId();
  const ink = onBrand ? "#ff7a00" : "#fff";

  return (
    <svg width={size} height={size} viewBox="0 0 60 60" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-front`} x1="8" y1="16" x2="50" y2="50" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ff9a3d" />
          <stop offset="1" stopColor="#e85d00" />
        </linearGradient>
        <linearGradient id={`${id}-back`} x1="10" y1="8" x2="50" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffd75e" />
          <stop offset="1" stopColor="#ffb300" />
        </linearGradient>
      </defs>
      <path transform="rotate(-24 30 30)" fill={onBrand ? "#ffd9a8" : `url(#${id}-back)`} d="M10 14h40a4 4 0 0 1 4 4v6a5 5 0 0 0 0 10v6a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4v-6a5 5 0 0 0 0-10v-6a4 4 0 0 1 4-4z" />
      <path transform="rotate(-8 30 32)" fill={onBrand ? "#fff" : `url(#${id}-front)`} d="M10 18h40a4 4 0 0 1 4 4v6a5 5 0 0 0 0 10v6a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4v-6a5 5 0 0 0 0-10v-6a4 4 0 0 1 4-4z" />
      <path transform="rotate(-8 30 32)" stroke={ink} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="0.1 5.4" d="M40 23v21" />
      <path transform="rotate(-8 30 32)" stroke={ink} strokeWidth="4" strokeLinecap="round" d="M16 27h14M23 27v13" />
    </svg>
  );
}

export function TixioLogo({ size = 36 }: { size?: number }) {
  return (
    <span className="tx-logo" style={{ display: "inline-flex", alignItems: "center", gap: 8, fontFamily: "Poppins, sans-serif", fontWeight: 700 }}>
      <span className="tx-logo-mark" style={{ display: "inline-flex" }}><TixioMark size={size} onBrand /></span>
      Tixio
    </span>
  );
}
