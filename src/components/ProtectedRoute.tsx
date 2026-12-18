import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

type AccessStatus = "checking" | "allowed" | "denied";

/**
 * Guarda de UX para las rutas /admin. La seguridad real está en las políticas
 * RLS de Supabase; esto solo evita mostrar el panel a quien no es admin.
 *
 * - Usa solo onAuthStateChange: el evento INITIAL_SESSION cubre la carga inicial.
 * - Vuelve a verificar únicamente cuando cambia el usuario. TOKEN_REFRESHED o el
 *   SIGNED_IN que se repite al volver a la pestaña ya no desmontan la página
 *   (antes se perdía lo capturado en un formulario).
 * - No se llama a Supabase dentro del callback (puede bloquear el cliente de
 *   auth); la consulta se difiere con setTimeout.
 */
export const ProtectedRoute = () => {
  const location = useLocation();
  const [status, setStatus] = useState<AccessStatus>("checking");

  useEffect(() => {
    let active = true;
    // undefined = aún no llega el primer evento de auth
    let verifiedUser: string | null | undefined = undefined;

    const verifyAdmin = async (userId: string) => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "admin")
        .limit(1);

      // Ignorar si se desmontó o si el usuario cambió mientras se consultaba
      if (!active || verifiedUser !== userId) return;
      setStatus(!error && data && data.length > 0 ? "allowed" : "denied");
    };

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const userId = session?.user.id ?? null;
      if (userId === verifiedUser) return;
      verifiedUser = userId;

      if (!userId) {
        setStatus("denied");
        return;
      }

      setStatus("checking");
      setTimeout(() => {
        verifyAdmin(userId).catch(() => {
          if (active && verifiedUser === userId) setStatus("denied");
        });
      }, 0);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  if (status === "checking") {
    return (
      <div className="min-h-screen grid place-items-center text-sm text-muted-foreground">
        Verificando sesión...
      </div>
    );
  }

  if (status === "denied") {
    return <Navigate to="/admin/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
};
