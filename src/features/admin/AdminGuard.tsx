import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { supabase } from "@/lib/supabase/client";

type AccessStatus = "checking" | "allowed" | "denied";

export async function isAdmin(userId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .limit(1);
  return !error && (data?.length ?? 0) > 0;
}

/**
 * Guarda de UX para /admin. La seguridad real está en las políticas RLS: esto
 * solo evita mostrar el panel a quien no es admin.
 *
 * - Solo vuelve a verificar cuando cambia el usuario (TOKEN_REFRESHED o el
 *   SIGNED_IN que se repite al volver a la pestaña no desmontan la página).
 * - No llama a Supabase dentro del callback de auth (puede bloquear el cliente);
 *   la consulta se difiere con setTimeout.
 */
export function AdminGuard({ children }: { children?: React.ReactNode }) {
  const location = useLocation();
  const [status, setStatus] = useState<AccessStatus>("checking");

  useEffect(() => {
    let active = true;
    let verifiedUser: string | null | undefined = undefined;

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const userId = session?.user.id ?? null;
      if (userId === verifiedUser) return;
      verifiedUser = userId;
      if (!userId) {
        setStatus("denied");
        return;
      }
      setStatus("checking");
      setTimeout(() => {
        isAdmin(userId)
          .then((ok) => active && verifiedUser === userId && setStatus(ok ? "allowed" : "denied"))
          .catch(() => active && verifiedUser === userId && setStatus("denied"));
      }, 0);
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  if (status === "checking") {
    return <div className="grid min-h-dvh place-items-center text-sm text-ink-500">Verificando sesión…</div>;
  }
  if (status === "denied") return <Navigate to="/admin/login" replace state={{ from: location }} />;
  return children ?? <Outlet />;
}
