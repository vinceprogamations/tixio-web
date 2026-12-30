"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icon";

/** Avisa quando a internet cai: o que aparece na tela pode ser a versão guardada. */
export function OfflineNotice() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  return (
    <div role="status">
      {offline && (
        <p className="tx-offline"><Icon name="wifi-off" size={18} />Você está sem internet. Comprar e entrar na conta volta quando a conexão voltar.</p>
      )}
    </div>
  );
}
