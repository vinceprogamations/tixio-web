interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  className?: string;
  rounded?: boolean;
  style?: React.CSSProperties;
}

/**
 * Bloco de carregamento. É só desenho: quem usa põe aria-busy no contêiner e
 * um role="status" com o texto, para o leitor de tela falar uma vez só.
 */
export function Skeleton({ width = "100%", height = "1rem", className = "", rounded = true, style }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`skeleton ${className}`}
      style={{ width, height, maxWidth: "100%", ...(rounded ? {} : { borderRadius: 0 }), ...style }}
    />
  );
}

export function SkeletonStats() {
  return (
    <div className="row g-3 mb-4" aria-busy="true">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="col-md-3 col-6"><Skeleton height={96} style={{ borderRadius: 16 }} /></div>
      ))}
    </div>
  );
}

export function SkeletonSuggestions() {
  return (
    <div className="row g-3 mb-4" aria-busy="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="col-md-4"><Skeleton height={300} style={{ borderRadius: 16 }} /></div>
      ))}
    </div>
  );
}

/** Lista de linhas com foto, usada em Meus ingressos. */
export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="d-grid gap-2">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="d-flex align-items-center gap-3 p-2 border rounded-3" style={{ minHeight: 88 }}>
          <Skeleton width={112} height={72} style={{ flex: "none" }} />
          <div className="flex-grow-1">
            <Skeleton width="55%" height={18} className="mb-2" />
            <Skeleton width="35%" height={14} />
          </div>
          <Skeleton width={120} height={44} className="d-none d-md-block" style={{ borderRadius: 12 }} />
        </div>
      ))}
    </div>
  );
}
