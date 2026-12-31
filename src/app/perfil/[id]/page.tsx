"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { Avatar } from "@/components/Avatar";
import { BackLink } from "@/components/BackLink";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { LoadError } from "@/components/LoadError";
import { ReviewList, type PublicReview } from "@/components/ReviewList";
import { Skeleton } from "@/components/Skeleton";
import { authHeader } from "@/lib/auth-header";
import { auth } from "@/lib/firebase";

interface Profile {
  name: string | null;
  photoURL: string | null;
  city: string | null;
  memberSince: number | null;
  email: string | null;
  reviews: PublicReview[];
}

export default function PublicProfilePage() {
  const { id } = useParams<{ id: string }>();
  const [profile, setProfile] = useState<Profile | "hidden" | "failed" | null>(null);
  const [own, setOwn] = useState(false);

  // Espera o login: quem está logado pode ver perfis restritos
  useEffect(() => onAuthStateChanged(auth, async (user) => {
    setOwn(user?.uid === id);
    try {
      const response = await fetch(`/api/profile/${encodeURIComponent(id)}/`, { headers: await authHeader() });
      setProfile(response.ok ? await response.json() : response.status < 500 && response.status !== 429 ? "hidden" : "failed");
    } catch {
      setProfile("failed");
    }
  }), [id]);

  if (profile === "failed") {
    return <div className="tx-page"><LoadError page title="Não conseguimos carregar o perfil" /></div>;
  }

  if (profile === "hidden") {
    return (
      <div className="tx-page">
        <EmptyState page icon="lock" title="Perfil não encontrado ou privado" text="Esta pessoa escolheu não mostrar o perfil, ou o link está errado.">
          <Link href="/evento" className="btn btn-brand">Ver todos os eventos</Link>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="tx-page">
      <div className="container" style={{ maxWidth: 960 }}>
        <BackLink href={own ? "/usuario" : "/evento"}>{own ? "Voltar aos meus ingressos" : "Ver todos os eventos"}</BackLink>
        {!profile ? <Skeleton height={144} style={{ borderRadius: 16 }} /> : (
          <>
            <div className="card p-4 mb-4 d-flex flex-row flex-wrap align-items-center gap-4">
              <Avatar src={profile.photoURL ?? undefined} name={profile.name ?? "Cliente"} size={96} shape="circle" />
              <div className="flex-grow-1" style={{ minWidth: 0 }}>
                <h1 className="tx-page-title mb-2">{profile.name || "Cliente"}</h1>
                <p className="d-flex flex-wrap gap-3 text-muted mb-0">
                  {profile.city && <span><Icon name="map-pin" size={16} className="me-1" />{profile.city}</span>}
                  {profile.memberSince && <span><Icon name="calendar-check" size={16} className="me-1" />Na Tixio desde {profile.memberSince}</span>}
                  {profile.email && <a href={`mailto:${profile.email}`}><Icon name="mail" size={16} className="me-1" />{profile.email}</a>}
                </p>
              </div>
              {own && <Link href="/configuracoes" className="btn btn-secondary"><Icon name="settings" size={16} className="me-2" />Escolher o que aparece</Link>}
            </div>
            <h2 className="tx-heading mb-3">Avaliações</h2>
            {profile.reviews.length > 0 ? <ReviewList reviews={profile.reviews} /> : <p className="text-muted">Nenhuma avaliação ainda</p>}
          </>
        )}
      </div>
    </div>
  );
}
