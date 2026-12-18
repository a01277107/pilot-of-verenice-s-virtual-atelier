import { ReactNode } from "react";
import { useNavigate, Link, NavLink } from "react-router";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { Switch } from "@/components/ui/switch";
import { LogOut, Package, ShoppingCart, Plus, BarChart3, Sparkles } from "lucide-react";
import { useSetChristmasEnabled, useSiteSettings } from "@/features/settings/useSiteSettings";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase/client";

export const AdminLayout = ({ children }: { children: ReactNode }) => {
  const navigate = useNavigate();
  const { christmasEnabled: xmasEnabled } = useSiteSettings();
  const setChristmas = useSetChristmasEnabled();

  const toggleXmas = async (v: boolean) => {
    try {
      await setChristmas.mutateAsync(v);
      toast.success(v ? "Sección Navidad activada" : "Sección Navidad oculta");
    } catch {
      toast.error("No se pudo cambiar la sección Navidad");
    }
  };

  const exitAdmin = async () => {
    await supabase.auth.signOut();
    navigate("/admin/login");
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border bg-card">
        <div className="container flex items-center justify-between py-3">
          <Link to="/admin"><Logo size="sm" /></Link>
          <nav className="hidden md:flex items-center gap-6">
            <NavLink to="/admin" end className={({ isActive }) =>
              `text-sm uppercase tracking-widest ${isActive ? "text-primary" : "text-muted-foreground"}`}>
              <Package className="inline h-4 w-4 mr-1" /> Productos
            </NavLink>
            <NavLink to="/admin/nuevo" className={({ isActive }) =>
              `text-sm uppercase tracking-widest ${isActive ? "text-primary" : "text-muted-foreground"}`}>
              <Plus className="inline h-4 w-4 mr-1" /> Nuevo
            </NavLink>
            <NavLink to="/admin/pedidos" className={({ isActive }) =>
              `text-sm uppercase tracking-widest ${isActive ? "text-primary" : "text-muted-foreground"}`}>
              <ShoppingCart className="inline h-4 w-4 mr-1" /> Pedidos
            </NavLink>
            <NavLink to="/admin/reportes" className={({ isActive }) =>
              `text-sm uppercase tracking-widest ${isActive ? "text-primary" : "text-muted-foreground"}`}>
              <BarChart3 className="inline h-4 w-4 mr-1" /> Reportes
            </NavLink>
          </nav>
          <div className="flex items-center gap-3">
            <label className="hidden sm:flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground cursor-pointer">
              <Sparkles className="h-3.5 w-3.5 text-accent" />
              Navidad
              <Switch checked={xmasEnabled} onCheckedChange={toggleXmas} />
            </label>
            <Button variant="ghost" size="sm" onClick={exitAdmin}>
              <LogOut className="h-4 w-4 mr-2" /> Salir
            </Button>
          </div>
        </div>
        <div className="sm:hidden border-t border-border container flex items-center justify-between py-2">
          <span className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-accent" /> Sección Navidad
          </span>
          <Switch checked={xmasEnabled} onCheckedChange={toggleXmas} />
        </div>
        <div className="md:hidden border-t border-border container flex gap-4 py-2 overflow-x-auto">
          <NavLink to="/admin" end className="text-xs uppercase tracking-widest">Productos</NavLink>
          <NavLink to="/admin/nuevo" className="text-xs uppercase tracking-widest">Nuevo</NavLink>
          <NavLink to="/admin/pedidos" className="text-xs uppercase tracking-widest">Pedidos</NavLink>
          <NavLink to="/admin/reportes" className="text-xs uppercase tracking-widest">Reportes</NavLink>
        </div>
      </header>
      <main className="flex-1 container py-8">{children}</main>
    </div>
  );
};
