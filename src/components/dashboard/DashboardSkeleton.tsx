import { Skeleton } from "@/components/Skeleton";

/** Mesmo desenho do painel pronto, para nada pular quando os dados chegam. */
export function DashboardSkeleton() {
  return (
    <div className="tx-page">
      <div className="container" style={{ maxWidth: 1200 }} aria-busy="true">
        <span role="status" className="visually-hidden">Carregando o painel</span>
        <div className="d-flex align-items-center gap-3 mb-4">
          <Skeleton width={64} height={64} style={{ borderRadius: 16 }} />
          <div>
            <Skeleton width={220} height={28} className="mb-2" />
            <Skeleton width={140} height={16} />
          </div>
        </div>
        <Skeleton height={48} className="mb-4" />
        <div className="row g-3 mb-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="col-6 col-lg-3"><Skeleton height={112} style={{ borderRadius: 16 }} /></div>
          ))}
        </div>
        <div className="card border-0">
          <div className="card-body p-4">
            <Skeleton width={160} height={24} className="mb-4" />
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} height={88} className="mb-2" style={{ borderRadius: 12 }} />)}
          </div>
        </div>
      </div>
    </div>
  );
}
