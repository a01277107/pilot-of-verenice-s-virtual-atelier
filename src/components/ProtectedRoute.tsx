import { useCallback, useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

const withTimeout = async <T,>(promiseLike: PromiseLike<T>, ms = 8000): Promise<T> => {
  return await Promise.race([
    Promise.resolve(promiseLike),
    new Promise<T>((_, reject) => {
      window.setTimeout(() => reject(new Error("timeout")), ms);
    }),
  ]);
};

export const ProtectedRoute = () => {
  const location = useLocation();
  const [checking, setChecking] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const resolveAdminAccess = useCallback(async (sessionUserId?: string) => {
    try {
      const userId =
        sessionUserId ??
        (await withTimeout(supabase.auth.getSession())).data.session?.user.id;

      if (!userId) {
        setIsAdmin(false);
        return;
      }

      const { data: roles, error } = await withTimeout(
        supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", userId)
          .eq("role", "admin")
          .limit(1)
      );

      if (error) {
        setIsAdmin(false);
        return;
      }

      setIsAdmin(Boolean(roles && roles.length > 0));
    } catch {
      setIsAdmin(false);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    const checkSession = async () => {
      if (!mounted) {
        return;
      }

      await resolveAdminAccess();
    };

    checkSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!mounted) {
        return;
      }

      if (!session) {
        setIsAdmin(false);
        setChecking(false);
        return;
      }

      setChecking(true);
      await resolveAdminAccess(session.user.id);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [resolveAdminAccess]);

  if (checking) {
    return (
      <div className="min-h-screen grid place-items-center text-sm text-muted-foreground">
        Verificando sesión...
      </div>
    );
  }

  if (!isAdmin) {
    return <Navigate to="/admin/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
};
