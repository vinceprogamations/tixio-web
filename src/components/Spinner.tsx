"use client";

export default function Spinner({ size = 24, color = "var(--brand)" }: { size?: number; color?: string }) {
  const style: React.CSSProperties = {
    width: size,
    height: size,
    border: `${Math.max(2, Math.round(size / 8))}px solid rgba(0,0,0,0.1)`,
    borderTopColor: color,
    borderRadius: "50%",
    animation: "tixio-spin 0.8s linear infinite"
  };
  return <span role="status" aria-live="polite" aria-label="Carregando" style={style} />;
}

// Inject keyframes globally once (safe in client component)
if (typeof document !== "undefined") {
  const id = "tixio-spinner-style";
  if (!document.getElementById(id)) {
    const s = document.createElement("style");
    s.id = id;
    s.textContent = `@keyframes tixio-spin { from { transform: rotate(0deg);} to { transform: rotate(360deg);} }`;
    document.head.appendChild(s);
  }
}


