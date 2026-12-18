import { Menu, ShoppingBag, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { SITE, buildWhatsAppUrl } from "@/config/site";
import { mainNav } from "@/config/navigation";
import { useCart } from "@/features/cart/cartContext";
import { useSiteSettings } from "@/features/settings/useSiteSettings";
import { cx } from "@/lib/cx";
import { Logo } from "./Logo";

export function SiteHeader() {
  const { count } = useCart();
  const { christmasEnabled, featured } = useSiteSettings();
  const festive = featured === "navidad";
  const nav = mainNav(christmasEnabled);
  const { pathname } = useLocation();
  // El menú queda abierto solo en la ruta donde se abrió: al navegar se cierra solo.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const setOpen = (next: boolean | ((v: boolean) => boolean)) =>
    setOpenAt((cur) => ((typeof next === "function" ? next(cur === pathname) : next) ? pathname : null));
  const panelRef = useRef<HTMLDivElement>(null);

  // Cierra el menú con Escape.
  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector("a")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenAt(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <a
        href={buildWhatsAppUrl("Hola Verenice, tengo una pregunta sobre la tienda.")}
        target="_blank"
        rel="noopener noreferrer"
        className={cx(
          "block px-4 py-2 text-center text-[0.8125rem] text-bone-100",
          festive ? "bg-wine-900 hover:bg-wine-950" : "bg-wine-800 hover:bg-wine-900",
        )}
      >
        {festive && <span className="text-gold-300">Edición Navideña · </span>}
        Pedidos por WhatsApp · <span className="tabular font-medium">{SITE.whatsappDisplay}</span>
      </a>

      <header className="sticky top-0 z-40 border-b border-line bg-bone-100/95 backdrop-blur-sm">
        <div className="container flex h-16 items-center justify-between gap-4">
          <button
            type="button"
            className="-ml-2 grid size-11 place-items-center text-ink-900 lg:hidden"
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={open}
            aria-controls="menu-movil"
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>

          <Link to="/" aria-label={`${SITE.name}, inicio`} className="shrink-0 max-lg:absolute max-lg:left-1/2 max-lg:-translate-x-1/2">
            <Logo />
          </Link>

          <nav aria-label="Principal" className="hidden items-center gap-7 lg:flex">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cx(
                    "py-1 text-[0.9375rem] transition-colors hover:text-wine-700",
                    isActive ? "text-wine-700 underline decoration-gold-500 underline-offset-[10px]" : "text-ink-700",
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <Link
            to="/carrito"
            className="relative -mr-2 grid size-11 place-items-center text-ink-900 hover:text-wine-700"
            aria-label={count > 0 ? `Tu bolsa, ${count} piezas` : "Tu bolsa, vacía"}
          >
            <ShoppingBag className="size-5" strokeWidth={1.6} />
            {count > 0 && (
              <span className="tabular absolute top-1.5 right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-wine-700 px-1 text-[0.6875rem] font-semibold text-bone-50">
                {count}
              </span>
            )}
          </Link>
        </div>

        <div
          id="menu-movil"
          ref={panelRef}
          hidden={!open}
          className="border-t border-line bg-bone-100 lg:hidden"
        >
          <nav aria-label="Menú" className="container py-3">
            <ul>
              {nav.map((item) => (
                <li key={item.to} className="border-b border-line last:border-0">
                  <NavLink
                    to={item.to}
                    className={({ isActive }) =>
                      cx("block py-3.5 font-serif text-2xl", isActive ? "text-wine-700" : "text-ink-900")
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <Link to="/#como-comprar" className="mt-2 mb-3 block text-sm text-ink-500 underline underline-offset-4">
              ¿Cómo comprar?
            </Link>
          </nav>
        </div>
      </header>
    </>
  );
}
