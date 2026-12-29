"use client";

import { useEffect, useState } from "react";

interface PushNotificationsProps {
  userId?: string;
}

export function PushNotifications({ userId }: PushNotificationsProps) {
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [isSupported, setIsSupported] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    setIsSupported('Notification' in window && 'serviceWorker' in navigator);
    
    if ('Notification' in window) {
      setPermission(Notification.permission);
    }
  }, []);

  const requestPermission = async () => {
    if (!('Notification' in window)) {
      alert('Seu navegador não suporta notificações');
      return;
    }

    const result = await Notification.requestPermission();
    setPermission(result);

    if (result === 'granted') {
      // Registrar service worker para notificações push
      if ('serviceWorker' in navigator) {
        try {
          const registration = await navigator.serviceWorker.register('/sw.js');
          console.log('Service Worker registrado:', registration);
        } catch (error) {
          console.error('Erro ao registrar Service Worker:', error);
        }
      }
    }
  };

  const sendTestNotification = () => {
    if (permission === 'granted') {
      new Notification('Tixio - Notificações Ativadas!', {
        body: 'Você receberá lembretes de eventos e atualizações importantes.',
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        tag: 'tixio-notification',
      });
    }
  };

  if (!isSupported) {
    return null;
  }

  if (permission === 'granted') {
    return (
      <div className="alert alert-success d-flex align-items-center justify-content-between mb-3">
        <div>
          <i className="fas fa-bell me-2"></i>
          <strong>Notificações ativadas!</strong>
          <small className="d-block text-muted">Você receberá lembretes de eventos</small>
        </div>
        <button
          className="btn btn-sm btn-outline-success"
          onClick={sendTestNotification}
          title="Testar notificação"
        >
          <i className="fas fa-bell"></i>
        </button>
      </div>
    );
  }

  return (
    <div className="alert alert-info d-flex align-items-center justify-content-between mb-3">
      <div>
        <i className="fas fa-bell-slash me-2"></i>
        <strong>Ative as notificações</strong>
        <small className="d-block text-muted">Receba lembretes de eventos importantes</small>
      </div>
      <button
        className="btn btn-sm btn-primary"
        onClick={requestPermission}
      >
        Ativar
      </button>
    </div>
  );
}

