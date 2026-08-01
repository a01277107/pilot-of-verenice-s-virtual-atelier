import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const AdminLogin = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
  const destination = useMemo(() => (from && from.startsWith("/admin") ? from : "/admin"), [from]);

  const ensureAdminAndEnter = useCallback(async (userId: string) => {
    const { data: roles, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .limit(1);

    if (error) {
      toast.error("No fue posible validar permisos de admin");
      return;
    }

    if (!roles || roles.length === 0) {
      await supabase.auth.signOut();
      toast.error("Acceso denegado: cuenta sin permisos de administrador");
      return;
    }

    navigate(destination, { replace: true });
  }, [destination, navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      setLoading(false);
      toast.error(error.message || "Credenciales inválidas");
      return;
    }

    const userId = data.user?.id;
    if (!userId) {
      setLoading(false);
      toast.error("No se pudo obtener la sesión del usuario");
      return;
    }

    await ensureAdminAndEnter(userId);
    setLoading(false);
  };

  useEffect(() => {
    document.title = "Admin — V' Boutique";

    (async () => {
      const { data } = await supabase.auth.getSession();
      const userId = data.session?.user.id;
      if (userId) {
        await ensureAdminAndEnter(userId);
      }
    })();
  }, [ensureAdminAndEnter]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md bg-card border border-border p-8 shadow-elegant">
        <div className="flex justify-center mb-6">
          <Logo />
        </div>
        <h1 className="font-serif text-3xl text-primary mb-2 text-center">Acceso Admin</h1>
        <p className="text-sm text-muted-foreground mb-6 text-center">
          Este acceso es exclusivo para administradores. Los clientes compran sin registrarse.
        </p>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <Label htmlFor="password">Contraseña</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <Button
            type="submit"
            disabled={loading}
            className="w-full bg-primary text-primary-foreground uppercase tracking-widest text-xs"
          >
            {loading ? "Ingresando..." : "Entrar al panel"}
          </Button>
        </form>
      </div>
    </div>
  );
};

export default AdminLogin;
