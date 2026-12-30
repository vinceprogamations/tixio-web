"use client";

import { Icon } from "@/components/Icon";
import { useEffect, useState } from "react";

interface PushNotificationsProps {
  /** Escolha salva na conta. Sem ela, vale só a permissão do navegador. */
  enabled?: boolean;
  onChange?: (enabled: boolean) => void;
}

/** Avisos deste navegador. Aparecem ao abrir a Tixio quando falta um dia ou menos para um evento. */
export function PushNotifications({ enabled = true, onChange }: PushNotificationsProps) {
  const [permission, setPermission] = useState<NotificationPermission | null>(null);

  useEffect(() => {
    if ("Notification" in window) setPermission(Notification.permission);
  }, []);

  if (!permission) return null;

  const turnOn = async () => {
    setPermission(await Notification.requestPermission());
    onChange?.(true);
  };
  const test = async () => {
    const options = { body: "É assim que avisamos quando um evento seu está chegando.", icon: "/icon-192.png", tag: "tixio-teste" };
    const worker = await navigator.serviceWorker?.getRegistration();
    if (worker) await worker.showNotification("Avisos da Tixio ligados", options);
    else new Notification("Avisos da Tixio ligados", options);
  };

  const active = permission === "granted" && enabled;
  return (
    <div className={`alert ${active ? "alert-success" : "alert-info"} d-flex flex-wrap align-items-center justify-content-between gap-2 mb-0`}>
      <div>
        <strong><Icon name={active ? "bell" : "bell-off"} className="me-2" />{active ? "Avisos ligados neste aparelho" : "Avisos neste aparelho"}</strong>
        <small className="d-block text-muted">
          {permission === "denied"
            ? "O navegador bloqueou os avisos. Libere nas permissões do site, ao lado do endereço."
            : "Quando você abrir a Tixio na véspera ou no dia de um evento seu."}
        </small>
      </div>
      {active && (
        <div className="d-flex gap-2">
          <button type="button" className="btn btn-sm btn-secondary" onClick={test}>Testar</button>
          {onChange && <button type="button" className="btn btn-sm btn-secondary" onClick={() => onChange(false)}>Desligar</button>}
        </div>
      )}
      {!active && permission !== "denied" && <button type="button" className="btn btn-sm btn-brand" onClick={turnOn}>Ativar</button>}
    </div>
  );
}
