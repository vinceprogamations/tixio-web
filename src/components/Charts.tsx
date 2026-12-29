import React from "react";
import {
	Chart as ChartJS,
	CategoryScale,
	LinearScale,
	PointElement,
	LineElement,
	BarElement,
	Title,
	Tooltip,
	Legend
} from "chart.js";
import { Line, Bar } from "react-chartjs-2";

ChartJS.register(
	CategoryScale,
	LinearScale,
	PointElement,
	LineElement,
	BarElement,
	Title,
	Tooltip,
	Legend
);

export function SalesByDayChart(props: { labels: string[]; values: number[] }) {
	const data = {
		labels: props.labels,
		datasets: [
			{
				label: "Ingressos vendidos",
				data: props.values,
				borderColor: "#6b7280",
				backgroundColor: "rgba(107, 114, 128, 0.1)",
				fill: true,
				tension: 0.3
			}
		]
	};
	const options = {
		responsive: true,
		plugins: {
			legend: { display: true },
			title: { display: false }
		}
	} as const;
	return <Line options={options} data={data} />;
}

export function RevenueByEventChart(props: { labels: string[]; values: number[]; unit?: "brl" | "tickets" }) {
  const inTickets = props.unit === "tickets";
  const data = {
    labels: props.labels,
    datasets: [
      {
        label: inTickets ? "Ingressos vendidos" : "Receita (BRL)",
        data: props.values,
        backgroundColor: "rgba(107, 114, 128, 0.3)"
      }
    ]
  };
  const options = {
    responsive: true,
    plugins: {
      legend: { display: true },
      title: { display: false }
    },
    scales: {
      y: {
        ticks: {
          callback: (value: any) =>
            inTickets
              ? value
              : Number(value).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
        }
      }
    }
  } as const;
  return <Bar options={options} data={data} />;
}

// Gráfico de Ritmo de Vendas (Sales Pace)
export function SalesPaceChart(props: { 
  labels: string[]; 
  values: number[]; 
  eventDate?: string;
  totalTickets?: number;
}) {
  const data = {
    labels: props.labels,
    datasets: [
      {
        label: "Ingressos vendidos acumulados",
        data: props.values,
        borderColor: "#ff7a00",
        backgroundColor: "rgba(255,122,0,0.2)",
        fill: true,
        tension: 0.3
      },
      ...(props.totalTickets ? [{
        label: "Meta (100%)",
        data: props.labels.map(() => props.totalTickets),
        borderColor: "#dc3545",
        backgroundColor: "rgba(220,53,69,0.1)",
        borderDash: [5, 5],
        fill: false
      }] : [])
    ]
  };
  const options = {
    responsive: true,
    plugins: {
      legend: { display: true },
      title: { display: false }
    },
    scales: {
      y: {
        beginAtZero: true,
        max: props.totalTickets ? props.totalTickets * 1.1 : undefined
      }
    }
  } as const;
  return <Line options={options} data={data} />;
}

// Gráfico de Comparação entre Eventos
export function EventComparisonChart(props: { 
  labels: string[]; 
  datasets: Array<{
    label: string;
    data: number[];
    borderColor: string;
    backgroundColor: string;
  }>;
}) {
  const data = {
    labels: props.labels,
    datasets: props.datasets
  };
  const options = {
    responsive: true,
    plugins: {
      legend: { display: true },
      title: { display: false }
    }
  } as const;
  return <Line options={options} data={data} />;
}
