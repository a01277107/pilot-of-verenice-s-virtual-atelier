import { ReactNode } from "react";
import { useNavigate, Link, NavLink } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";
import { LogOut, Package, ShoppingCart, Plus, BarChart3 } from "lucide-react";

export const AdminLayout = ({ children }: { children: ReactNode }) => {
  const navigate = useNavigate();

  const exitAdmin = () => {
    navigate("/");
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
          <Button variant="ghost" size="sm" onClick={exitAdmin}>
            <LogOut className="h-4 w-4 mr-2" /> Salir
          </Button>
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
