import { ExternalLink, LogOut } from "lucide-react";
import { Suspense } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router";
import { toast } from "sonner";
import { useSiteSettings } from "@/features/settings/useSiteSettings";
import { useSetChristmasEnabled } from "./useSetChristmasEnabled";
import { Logo } from "@/layout/Logo";
import { cx } from "@/lib/cx";
import { queryClient } from "@/lib/queryClient";
import { supabase } from "@/lib/supabase/client";
import { Switch } from "@/ui/Switch";

const NAV = [
  { to: "/admin", label: "Productos", end: true },
  { to: "/admin/pedidos", label: "Pedidos" },
  { to: "/admin/reportes", label: "Reportes" },
  { to: "/admin/inicio", label: "Inicio" },
];

function ChristmasToggle() {
  const { christmasEnabled, isLoading } = useSiteSettings();
  const setChristmas = useSetChristmasEnabled();
  return (
    <Switch
      label="Sección Navidad"
      checked={christmasEnabled}
      disabled={isLoading || setChristmas.isPending}
      onChange={(v) =>
        setChristmas.mutate(v, {
          onSuccess: () => toast.success(v ? "Navidad visible en la tienda" : "Navidad oculta"),
          onError: () => toast.error("No se pudo cambiar la sección Navidad"),
        })
      }
    />
  );
}

export function AdminLayout() {
  const navigate = useNavigate();
  const signOut = async () => {
    await supabase.auth.signOut();
    queryClient.removeQueries({ queryKey: ["admin"] });
    navigate("/admin/login");
  };

  return (
    <div className="min-h-dvh bg-bone-100">
      <header className="sticky top-0 z-40 border-b border-line bg-bone-50">
        <div className="container flex h-16 items-center justify-between gap-4">
          <Link to="/admin" className="flex items-center gap-3">
            <Logo />
            <span className="hidden border-l border-line pl-3 text-sm text-ink-500 sm:inline">Panel</span>
          </Link>
          <div className="flex items-center gap-5">
            <div className="hidden md:block">
              <ChristmasToggle />
            </div>
            <a href="/" target="_blank" rel="noopener noreferrer" className="hidden items-center gap-1 text-sm text-ink-500 hover:text-wine-700 sm:inline-flex">
              Ver tienda <ExternalLink className="size-3.5" />
            </a>
            <button type="button" onClick={signOut} className="inline-flex items-center gap-1.5 text-sm text-ink-700 hover:text-wine-700">
              <LogOut className="size-4" /> Salir
            </button>
          </div>
        </div>
        <nav aria-label="Panel" className="container scrollbar-none flex gap-6 overflow-x-auto">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cx(
                  "relative shrink-0 py-3 text-[0.9375rem]",
                  isActive ? "text-wine-700 after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:bg-gold-500" : "text-ink-500 hover:text-ink-900",
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <div className="container border-b border-line py-3 md:hidden">
        <ChristmasToggle />
      </div>
      <main className="container py-8">
        <Suspense fallback={<div className="min-h-[50vh]" aria-busy="true" />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}

export function AdminPageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <h1 className="text-3xl text-wine-700 md:text-4xl">{title}</h1>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </div>
  );
}
