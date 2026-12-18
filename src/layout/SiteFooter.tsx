import { Link } from "react-router";
import { SITE, buildWhatsAppUrl } from "@/config/site";
import { mainNav } from "@/config/navigation";
import { useSiteSettings } from "@/features/settings/useSiteSettings";
import { PrivacyLink } from "@/features/legal/PrivacyNotice";
import { Logo } from "./Logo";

export function SiteFooter() {
  const { christmasEnabled } = useSiteSettings();
  return (
    <footer className="mt-24 bg-wine-800 text-bone-100">
      <div className="container grid gap-10 py-14 md:grid-cols-12">
        <div className="md:col-span-5">
          <Logo tone="bone" />
          <p className="mt-6 max-w-sm font-serif text-xl leading-snug text-bone-50 italic">
            “Veinte años eligiendo lo mejor de cada temporada para ti.”
          </p>
          <p className="mt-2 text-sm text-gold-300">— {SITE.owner}</p>
        </div>

        <nav aria-label="Colecciones" className="md:col-span-3">
          <h2 className="kicker text-gold-300!">Colecciones</h2>
          <ul className="mt-4 space-y-2.5 text-[0.9375rem]">
            {mainNav(christmasEnabled).map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="text-bone-100 hover:text-bone-50 hover:underline">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="md:col-span-4">
          <h2 className="kicker text-gold-300!">Contacto</h2>
          <p className="mt-4 text-[0.9375rem] text-bone-100">
            Pedidos, tallas y entregas por WhatsApp. Te responde Verenice.
          </p>
          <a
            href={buildWhatsAppUrl("Hola Verenice, tengo una pregunta sobre la tienda.")}
            target="_blank"
            rel="noopener noreferrer"
            className="tabular mt-3 inline-block font-serif text-2xl text-bone-50 underline decoration-gold-400 underline-offset-[6px]"
          >
            {SITE.whatsappDisplay}
          </a>
        </div>
      </div>
      <div className="border-t border-bone-50/15">
        <div className="container flex flex-col gap-1 py-5 text-xs text-bone-200/80 sm:flex-row sm:justify-between">
          <span>© {new Date().getFullYear()} {SITE.name} {SITE.tagline}</span>
          <span className="flex gap-5">
            <Link to="/#como-comprar" className="hover:text-bone-50">
              Cómo comprar
            </Link>
            <PrivacyLink className="no-underline hover:text-bone-50 hover:underline" />
          </span>
        </div>
      </div>
    </footer>
  );
}
