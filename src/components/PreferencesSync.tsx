"use client";

import { useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { parseEventDate } from "@/utils/dateUtils";
import { readPreferences, storePreferences } from "@/utils/preferences";

const DAY = 24 * 60 * 60 * 1000;

/** Aviso neste aparelho, uma vez por evento, quando falta um dia ou menos. */
async function showEventAlerts(uid: string) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const tickets = await getDocs(query(collection(db, "tickets"), where("userUid", "==", uid)));
  const eventIds = [...new Set(tickets.docs.map((ticket) => ticket.data().eventId as string))];
  const today = new Date().setHours(0, 0, 0, 0);
  for (const id of eventIds) {
    const key = `tixio-avisado-${id}`;
    if (localStorage.getItem(key)) continue;
    const event = (await getDoc(doc(db, "events", id))).data();
    const days = event ? Math.round(((parseEventDate(event.date)?.getTime() ?? 0) - today) / DAY) : -1;
    if (!event || days < 0 || days > 1) continue;
    const options = { body: `${days === 0 ? "É hoje" : "É amanhã"}. ${event.location ?? ""}`, icon: "/icon-192.png", tag: key };
    const worker = await navigator.serviceWorker?.getRegistration();
    // No Android, só o service worker pode mostrar notificações
    if (worker) await worker.showNotification(event.eventName ?? "Seu evento", options);
    else new Notification(event.eventName ?? "Seu evento", options);
    localStorage.setItem(key, "1");
  }
}

export function PreferencesSync() {
  useEffect(() => {
    document.documentElement.lang = readPreferences().language;
    return onAuthStateChanged(auth, async (user) => {
      if (!user) return;
      try {
        const data = (await getDoc(doc(db, "users", user.uid))).data();
        if (data?.preferences && storePreferences(data.preferences)) return window.location.reload();
        if (data?.type === "person" && data.preferences?.pushNotifications !== false) await showEventAlerts(user.uid);
      } catch (error) {
        console.warn("Preferências não carregadas:", error);
      }
    });
  }, []);
  return null;
}
