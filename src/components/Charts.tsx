import React from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Filler,
  Tooltip,
} from "chart.js";
import { Line, Bar } from "react-chartjs-2";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Filler, Tooltip);

// O canvas não lê variáveis do CSS, por isso as cores se repetem aqui.
export const CHART_COLORS = {
  main: "#ff7a00",
  secondary: "#343a40",
  area: "rgba(255, 122, 0, 0.12)",
  grid: "#e9ecef",
  text: "#5a6268",
};

ChartJS.defaults.font.family = "Inter, sans-serif";
ChartJS.defaults.font.size = 12;
ChartJS.defaults.color = CHART_COLORS.text;

export const chartTooltip = {
  backgroundColor: "#ffffff",
  titleColor: "#343a40",
  bodyColor: "#343a40",
  borderColor: "#e8ddd2",
  borderWidth: 1,
  cornerRadius: 8,
  padding: 12,
  displayColors: false,
};

const brl = (value: number, digits = 2) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: digits, minimumFractionDigits: digits });

const shorten = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

/** "2026-12-28" vira "28/12" e "2026-12" vira "12/2026". */
function dateLabel(label: string) {
  const [year, month, day] = label.split("-");
  if (!month) return label;
  return day ? `${day}/${month}` : `${month}/${year}`;
}

const integerTicks = { precision: 0 };

export function SalesByDayChart({ labels, values }: { labels: string[]; values: number[] }) {
  return (
    <Line
      aria-label="Ingressos vendidos ao longo do tempo"
      data={{
        labels: labels.map(dateLabel),
        datasets: [
          {
            data: values,
            borderColor: CHART_COLORS.main,
            backgroundColor: CHART_COLORS.area,
            pointBackgroundColor: CHART_COLORS.main,
            borderWidth: 2,
            pointRadius: 3,
            pointHitRadius: 16,
            fill: true,
            tension: 0.25,
            cubicInterpolationMode: "monotone",
          },
        ],
      }}
      options={{
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          tooltip: {
            ...chartTooltip,
            callbacks: { label: (item) => `${item.parsed.y} ${item.parsed.y === 1 ? "ingresso" : "ingressos"}` },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkipPadding: 16 } },
          y: { beginAtZero: true, grid: { color: CHART_COLORS.grid }, border: { display: false }, ticks: integerTicks },
        },
      }}
    />
  );
}

/** Barras deitadas: nome de evento é longo e não cabe embaixo de coluna. */
export function RevenueByEventChart({ labels, values, unit = "brl" }: { labels: string[]; values: number[]; unit?: "brl" | "tickets" }) {
  const inTickets = unit === "tickets";
  const sorted = labels.map((label, i) => ({ label, value: values[i] })).sort((a, b) => b.value - a.value);
  return (
    <Bar
      aria-label={inTickets ? "Ingressos vendidos por lote" : "Receita por evento"}
      data={{
        labels: sorted.map((item) => item.label),
        datasets: [{ data: sorted.map((item) => item.value), backgroundColor: CHART_COLORS.main, borderRadius: 4, maxBarThickness: 24 }],
      }}
      options={{
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          tooltip: {
            ...chartTooltip,
            callbacks: { label: (item) => (inTickets ? `${item.parsed.x} ingressos` : brl(Number(item.parsed.x))) },
          },
        },
        scales: {
          x: {
            beginAtZero: true,
            grid: { color: CHART_COLORS.grid },
            border: { display: false },
            ticks: inTickets
              ? { ...integerTicks, maxTicksLimit: 5 }
              : { maxTicksLimit: 4, callback: (value) => brl(Number(value), 0) },
          },
          y: {
            grid: { display: false },
            ticks: { callback: (_, index) => shorten(sorted[index]?.label ?? "", 20) },
          },
        },
      }}
    />
  );
}
