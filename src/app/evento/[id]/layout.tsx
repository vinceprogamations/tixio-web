import type { Metadata } from "next";
import { adminDb } from "@/lib/firebase-admin";
import { formatEventDate } from "@/utils/dateUtils";

/** Título, descrição e foto do evento na aba, na busca e ao compartilhar o link. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const event = await adminDb.collection("events").doc(id).get().then((snap) => snap.data(), (error) => {
    console.error("Erro ao montar os metadados do evento:", error);
    return undefined;
  });
  if (!event || event.draft) return { title: { absolute: "Evento | Tixio" }, robots: { index: false } };

  const name = event.eventName || "Evento";
  const text = event.description || `${name}, ${formatEventDate(event.date)}, ${event.location || "local a confirmar"}`;
  const description = text.length > 160 ? `${text.slice(0, 157)}...` : text;
  return {
    title: { absolute: `${name} | Tixio` },
    description,
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: "Tixio",
      url: `/evento/${id}/`,
      title: name,
      description,
      ...(event.imageUrl && { images: [{ url: event.imageUrl, alt: name }] }),
    },
    twitter: { card: "summary_large_image", title: name, description, ...(event.imageUrl && { images: [event.imageUrl] }) },
  };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
