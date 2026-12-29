"use client";

import { useEffect, useState } from "react";

export default function BackToTop() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const onScroll = () => setVisible(window.scrollY > 300);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  if (!visible) return null;
  return (
    <button
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="btn btn-brand"
      style={{ position: "fixed", right: 16, bottom: 16, borderRadius: 9999, padding: "10px 14px", boxShadow: "0 4px 12px rgba(0,0,0,0.2)" }}
      aria-label="Voltar ao topo"
    >
      ↑
    </button>
  );
}


