import { Link, NavLink, useLocation } from "react-router";
import { ShoppingBag, Menu, X } from "lucide-react";
import { useState } from "react";
import { Logo } from "./Logo";
import { useCart } from "@/contexts/CartContext";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useSiteSettings } from "@/features/settings/useSiteSettings";

export const Header = () => {
  const { count } = useCart();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const { christmasEnabled: xmasEnabled } = useSiteSettings();

  const navItems = [
    { to: "/primavera-verano", label: "Primavera / Verano" },
    { to: "/otono-invierno", label: "Otoño / Invierno" },
    ...(xmasEnabled ? [{ to: "/navidad", label: "Navidad" }] : []),
    { to: "/joyeria", label: "Joyería" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="container flex items-center justify-between py-3 md:py-4">
        <Link to="/" className="shrink-0">
          <Logo size="sm" />
        </Link>

        <nav className="hidden lg:flex items-center gap-8">
          {navItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `text-sm uppercase tracking-[0.18em] transition-smooth hover:text-primary ${
                  isActive ? "text-primary" : "text-foreground/70"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link to="/carrito">
            <Button variant="ghost" size="icon" className="relative" aria-label="Carrito">
              <ShoppingBag className="h-5 w-5" />
              {count > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">
                  {count}
                </span>
              )}
            </Button>
          </Link>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Menú">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[280px] bg-background">
              <div className="mt-8 flex flex-col gap-6">
                <Logo size="sm" />
                <nav className="flex flex-col gap-4">
                  {navItems.map(item => (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setOpen(false)}
                      className={`text-base uppercase tracking-[0.15em] py-2 border-b border-border ${
                        location.pathname === item.to ? "text-primary" : "text-foreground/80"
                      }`}
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
};
