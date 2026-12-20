import { useEffect, useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router";
import { Logo } from "@/layout/Logo";
import { supabase } from "@/lib/supabase/client";
import { usePageMeta } from "@/lib/usePageMeta";
import { Button } from "@/ui/Button";
import { Field, Input } from "@/ui/Field";
import { isAdmin } from "./AdminGuard";

export default function LoginPage() {
  usePageMeta("Acceso al panel");
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname;
  const destination = from?.startsWith("/admin") ? from : "/admin";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enterIfAdmin = async (userId: string) => {
    if (await isAdmin(userId)) {
      navigate(destination, { replace: true });
      return true;
    }
    await supabase.auth.signOut();
    setError("Esta cuenta no tiene permisos de administración.");
    return false;
  };

  // Si ya hay sesión de admin, entra directo.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const id = data.session?.user.id;
      if (id) isAdmin(id).then((ok) => ok && navigate(destination, { replace: true }));
    });
  }, [destination, navigate]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data.user) {
      // Mensaje genérico: no revela si el correo existe.
      setError("Correo o contraseña incorrectos.");
      setLoading(false);
      return;
    }
    await enterIfAdmin(data.user.id);
    setLoading(false);
  };

  return (
    <div className="grid min-h-dvh place-items-center bg-bone-100 px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <form onSubmit={submit} className="space-y-5 border border-line bg-bone-50 p-7">
          <div>
            <h1 className="text-3xl text-wine-700">Panel de la tienda</h1>
            <p className="mt-1 text-sm text-ink-500">Acceso solo para administración.</p>
          </div>
          <Field label="Correo">
            {(a) => (
              <Input {...a} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            )}
          </Field>
          <Field label="Contraseña">
            {(a) => (
              <Input
                {...a}
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </Field>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <Button type="submit" block size="lg" disabled={loading}>
            {loading ? "Entrando…" : "Entrar"}
          </Button>
        </form>
      </div>
    </div>
  );
}
