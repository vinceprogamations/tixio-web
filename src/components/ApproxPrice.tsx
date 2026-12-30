"use client";

import { useEffect, useState } from "react";
import { readPreferences } from "@/utils/preferences";

let rates: Promise<Record<string, number>> | null = null;
const loadRates = () =>
  (rates ??= fetch("/api/exchange-rate/")
    .then((response) => (response.ok ? response.json() : Promise.reject(new Error("sem cotação"))))
    .then((data) => data.rates)
    .catch(() => {
      rates = null;
      return {};
    }));

/** Valor aproximado na moeda escolhida nas configurações. A cobrança é sempre em reais. */
export function ApproxPrice({ value, className = "" }: { value: number; className?: string }) {
  const [text, setText] = useState("");

  useEffect(() => {
    const { currency, language } = readPreferences();
    if (currency === "BRL" || !value) return setText("");
    let active = true;
    loadRates().then((all) => {
      if (active && all[currency]) setText((value * all[currency]).toLocaleString(language, { style: "currency", currency }));
    });
    return () => {
      active = false;
    };
  }, [value]);

  return text ? <small className={`tx-approx ${className}`} title="Valor aproximado. A cobrança é feita em reais.">≈ {text}</small> : null;
}
