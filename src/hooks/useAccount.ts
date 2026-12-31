import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, getDoc, onSnapshot, type DocumentData } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { loginUrl } from "@/utils/redirect";

type Account = { status: "loading" | "failed"; user: null; data: null } | { status: "ready"; user: User; data: DocumentData };

/** Conta do organizador. Quem não entrou vai para o login e volta; cliente vai para a própria conta. */
export function useOrganizer(): Account {
  const router = useRouter();
  const [account, setAccount] = useState<Account>({ status: "loading", user: null, data: null });

  useEffect(() => {
    let active = true; // quem saiu da página antes da resposta não pode ser redirecionado
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) return router.replace(loginUrl());
      try {
        const data = (await getDoc(doc(db, "users", user.uid))).data();
        if (!active) return;
        if (data?.type !== "company") return router.replace("/usuario");
        setAccount({ status: "ready", user, data });
      } catch (error) {
        console.error("Erro ao carregar a conta:", error);
        if (active) setAccount({ status: "failed", user: null, data: null });
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [router]);

  return account;
}

/** Quem está usando o site, para os menus. Acompanha o cadastro: quem acabou de criar uma empresa já vê o menu dela. */
export function useSession() {
  const [session, setSession] = useState<{ loading: boolean; user: User | null; type: "person" | "company" | null }>({ loading: true, user: null, type: null });

  useEffect(() => {
    let stop = () => {};
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      stop();
      stop = () => {};
      setSession({ loading: false, user, type: null });
      if (user) stop = onSnapshot(doc(db, "users", user.uid), (snap) => setSession({ loading: false, user, type: snap.data()?.type ?? null }), () => {});
    });
    return () => {
      stop();
      unsubscribe();
    };
  }, []);

  return session;
}
