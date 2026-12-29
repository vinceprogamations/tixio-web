"use client";

import { Skeleton } from "./Skeleton";

export function EventCardSkeleton() {
  return (
    <div className="card event-card h-100 shadow-sm border-0" style={{ borderRadius: "16px" }}>
      <div className="position-relative">
        <Skeleton width="100%" height="200px" rounded={false} style={{ borderRadius: "16px 16px 0 0" }} />
        <div className="position-absolute" style={{ top: "10px", left: "10px" }}>
          <Skeleton width="60px" height="24px" style={{ borderRadius: "12px" }} />
        </div>
        <div className="position-absolute" style={{ top: "10px", right: "10px" }}>
          <Skeleton width="80px" height="24px" style={{ borderRadius: "12px" }} />
        </div>
      </div>
      <div className="card-body d-flex flex-column">
        <Skeleton width="80%" height="1.5rem" className="mb-2" />
        <Skeleton width="60%" height="1rem" className="mb-2" />
        <Skeleton width="50%" height="1rem" className="mb-3" />
        <div className="mt-auto">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <div>
              <Skeleton width="100px" height="1.5rem" className="mb-1" />
              <Skeleton width="120px" height="0.9rem" />
            </div>
          </div>
          <Skeleton width="100%" height="40px" style={{ borderRadius: "8px" }} />
        </div>
      </div>
    </div>
  );
}

