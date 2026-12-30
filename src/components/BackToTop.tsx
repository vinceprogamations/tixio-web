"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";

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
      onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}
      className="btn btn-brand tx-top"
      aria-label="Voltar ao topo"
    >
      <Icon name="arrow-up" size={20} />
    </button>
  );
}


