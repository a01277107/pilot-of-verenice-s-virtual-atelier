import { ArrowRight, MessageCircle, Send, ShoppingBag } from "lucide-react";
import { useEffect } from "react";
import { Link, useLocation } from "react-router";
import jewelryLg from "@/assets/img/jewelry-1200.webp";
import jewelrySm from "@/assets/img/jewelry-640.webp";
import { HERO_PRESETS, type HeroPreset } from "@/config/heroPresets";
import { COLLECTIONS } from "@/config/navigation";
import { SITE, buildWhatsAppUrl } from "@/config/site";
import { jewelryVisitMessage } from "@/features/checkout/whatsappMessage";
import { heroImageSet, type HeroKey } from "@/features/settings/homeHero";
import { useSiteSettings } from "@/features/settings/useSiteSettings";
import { cx } from "@/lib/cx";
import { usePageMeta } from "@/lib/usePageMeta";
import { ButtonAnchor, ButtonLink, TextLink } from "@/ui/Button";
import type { CatalogFilter } from "../api";
import { ProductCard } from "../components/ProductCard";
import { useCatalog } from "../hooks";

interface HomeHero extends Omit<HeroPreset, "label"> {
  key: HeroKey;
}

/** Portada vigente: la temporada elegida en el panel con sus textos y foto personalizados. */
function useHomeHero(): { hero: HomeHero; ready: boolean } {
  const { featured, homeHero, isPending } = useSiteSettings();
  const { label: _label, ...preset } = HERO_PRESETS[featured];
  const custom = homeHero.overrides[featured] ?? {};
  const title = custom.title ?? preset.title;
  return {
    ready: !isPending,
    hero: {
      ...preset,
      key: featured,
      title,
      subtitle: custom.subtitle ?? preset.subtitle,
      image: custom.image_url ? { ...heroImageSet(custom.image_url), alt: title } : preset.image,
    },
  };
}

function Hero({ hero }: { hero: HomeHero }) {
  const festive = hero.tone === "festive";
  return (
    // En el celular la foto ocupa todo el ancho y el texto va encima; en pantallas grandes, lado a lado.
    <section className={cx("relative", festive && "md:bg-wine-900")}>
      <div className={cx("relative md:container md:grid md:grid-cols-12 md:items-center md:gap-10", festive ? "md:py-14" : "md:pt-12")}>
        <div className="absolute inset-x-0 bottom-0 z-10 px-5 pb-8 md:static md:col-span-5 md:p-0">
          <p className={cx("kicker text-bone-100!", festive ? "md:text-gold-300!" : "md:text-gold-700!")}>{hero.kicker}</p>
          <h1 className={cx("mt-3 text-[2.375rem] leading-[1.05] text-bone-50 md:text-[3.5rem]", !festive && "md:text-wine-700")}>
            {hero.title}
          </h1>
          <p className={cx("mt-4 hidden max-w-sm text-lg md:block", festive ? "text-bone-100/85" : "text-ink-700")}>
            {hero.subtitle}
          </p>
          {/* Crema sobre la foto (y sobre vino); vino sobre el fondo hueso en pantallas grandes. */}
          <ButtonLink
            to={hero.cta.to}
            size="lg"
            variant="cream"
            className={cx("mt-6 md:mt-8", !festive && "md:bg-wine-700 md:text-bone-50 md:hover:bg-wine-800")}
          >
            {hero.cta.label}
          </ButtonLink>
        </div>
        <figure className="relative md:col-span-6 md:col-start-7">
          <img
            key={hero.image.src}
            src={hero.image.src}
            srcSet={hero.image.srcSet || undefined}
            sizes="(min-width: 768px) 46vw, 100vw"
            alt={hero.image.alt}
            width={800}
            height={1000}
            fetchPriority="high"
            decoding="async"
            className="aspect-[4/5] w-full bg-bone-300 object-cover md:rounded-xl"
          />
          {/* Degradado solo en la parte baja, para que el título se lea sobre la foto. */}
          <div
            aria-hidden
            className={cx(
              "absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t to-transparent md:hidden",
              festive ? "from-wine-950/85 via-wine-950/35" : "from-ink-900/75 via-ink-900/30",
            )}
          />
        </figure>
      </div>
    </section>
  );
}

function HeroPlaceholder() {
  return <div className="aspect-[4/5] w-full bg-bone-300 md:container md:mt-12 md:aspect-[12/5] md:rounded-xl" aria-busy="true" />;
}

interface ProductRowProps {
  title: string;
  filter: CatalogFilter;
  to: string;
  /** Qué mostrar si la temporada aún no tiene piezas. */
  fallback?: React.ReactNode;
}

function ProductRow({ title, filter, to, fallback = null }: ProductRowProps) {
  const { products, isLoading } = useCatalog(filter, null, 4);
  if (!isLoading && products.length === 0) return fallback;

  return (
    <section aria-labelledby="fila-destacada" className="container mt-10 md:mt-20">
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 id="fila-destacada" className="text-2xl text-ink-900 md:text-4xl">
          {title}
        </h2>
        <TextLink to={to} className="shrink-0 text-sm">
          Ver todo
        </TextLink>
      </div>
      {/* Carrusel deslizable en el celular, cuadrícula en pantallas grandes */}
      <div className="scrollbar-none -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-4 md:gap-7 md:overflow-visible md:px-0">
        {isLoading
          ? Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="w-[62vw] max-w-64 shrink-0 md:w-auto md:max-w-none">
                <div className="aspect-[4/5] animate-pulse rounded-xl bg-bone-300" />
              </div>
            ))
          : products.map((p) => (
              <div key={p.id} className="w-[62vw] max-w-64 shrink-0 snap-start md:w-auto md:max-w-none">
                <ProductCard product={p} quickAdd />
              </div>
            ))}
      </div>
    </section>
  );
}

/** Ruta de la colección destacada, para mostrarla primero. */
const FEATURED_PATH: Partial<Record<HeroKey, string>> = {
  primavera_verano: "/primavera-verano",
  otono_invierno: "/otono-invierno",
  navidad: "/navidad",
};

function CollectionsGrid({ featured }: { featured: HeroKey }) {
  const { christmasEnabled } = useSiteSettings();
  const first = FEATURED_PATH[featured];
  const list = COLLECTIONS.filter((c) => !c.christmasOnly || christmasEnabled).sort(
    (a, b) => Number(b.path === first) - Number(a.path === first),
  );
  // Con un número impar, la primera tarjeta ocupa el ancho completo en el celular.
  const wideFirst = list.length % 2 === 1;

  return (
    <section aria-labelledby="colecciones" className="container mt-16 md:mt-28">
      <h2 id="colecciones" className="mb-5 text-2xl text-ink-900 md:text-4xl">
        Colecciones
      </h2>
      <ul className={cx("grid grid-cols-2 gap-x-3 gap-y-6 md:gap-7", list.length >= 3 ? "md:grid-cols-3" : "md:grid-cols-2")}>
        {list.map((c, i) => {
          const wide = wideFirst && i === 0;
          return (
            <li key={c.path} className={cx(wide && "col-span-2 md:col-span-1")}>
              <Link to={c.path} className="group block">
                <div className="overflow-hidden rounded-xl bg-bone-300">
                  {c.image && (
                    <img
                      src={c.image.sm}
                      srcSet={`${c.image.sm} 400w, ${c.image.lg} 800w`}
                      sizes={wide ? "(min-width: 768px) 33vw, 100vw" : "(min-width: 768px) 33vw, 50vw"}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      width={400}
                      height={500}
                      className={cx(
                        "w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]",
                        wide ? "aspect-[4/3] md:aspect-[4/5]" : "aspect-[4/5]",
                      )}
                    />
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <span className="font-serif text-lg leading-snug text-ink-900 group-hover:text-wine-700 md:text-xl">
                    {c.title}
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-wine-700 transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function JewelryBand() {
  return (
    <section aria-labelledby="joyeria-home" className="mt-16 bg-wine-800 text-bone-100 md:mt-28">
      <div className="container grid items-center gap-8 py-12 md:grid-cols-12 md:gap-10 md:py-20">
        <img
          src={jewelrySm}
          srcSet={`${jewelrySm} 640w, ${jewelryLg} 1200w`}
          sizes="(min-width: 768px) 50vw, 100vw"
          alt="Collares, aretes y anillo en oro sobre seda color hueso"
          loading="lazy"
          decoding="async"
          width={1200}
          height={900}
          className="aspect-[4/3] w-full rounded-xl object-cover md:col-span-6"
        />
        <div className="md:col-span-5 md:col-start-8">
          {/* Cada frase se mantiene entera: en el celular el salto cae en el punto. */}
          <p className="kicker text-gold-300!">
            <span className="whitespace-nowrap">Joyería en oro y plata</span> ·{" "}
            <span className="whitespace-nowrap">Ideas para regalar</span>
          </p>
          <h2 id="joyeria-home" className="mt-3 text-[2rem] text-bone-50 md:text-5xl">
            Piezas que se eligen en persona
          </h2>
          <p className="mt-4 max-w-md text-bone-100/90">
            Verenice te lleva la colección a casa para que la veas, la pruebes y elijas con calma.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
            <ButtonAnchor variant="cream" size="lg" href={buildWhatsAppUrl(jewelryVisitMessage())}>
              Agendar una visita
            </ButtonAnchor>
            <Link to="/joyeria" className="text-sm text-bone-50 underline decoration-gold-400 underline-offset-[5px]">
              Ver piezas
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { icon: ShoppingBag, title: "Elige tus piezas", text: "Talla y color; tu bolsa se guarda en este celular." },
  { icon: Send, title: "Envía tu pedido", text: "Solo nombre y dirección. Sin registro ni pagos en línea." },
  { icon: MessageCircle, title: "Confirma por WhatsApp", text: `${SITE.owner} te escribe para el pago y la entrega.` },
];

function HowToBuy() {
  return (
    <section id="como-comprar" aria-labelledby="como-comprar-titulo" className="container mt-14 scroll-mt-24 md:mt-20">
      <div className="rounded-xl border border-line bg-bone-50 px-5 py-6 md:grid md:grid-cols-12 md:items-center md:gap-8 md:px-8">
        <h2 id="como-comprar-titulo" className="text-xl text-ink-900 md:col-span-3 md:text-2xl">
          Cómo comprar
        </h2>
        <ul className="mt-4 divide-y divide-line md:col-span-9 md:mt-0 md:grid md:grid-cols-3 md:gap-6 md:divide-y-0">
          {STEPS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0 md:p-0">
              <Icon className="mt-0.5 size-[18px] shrink-0 text-gold-700" strokeWidth={1.75} aria-hidden />
              <p className="text-sm leading-snug text-ink-500">
                <span className="block font-medium text-ink-900">{title}</span>
                {text}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function HomePage() {
  usePageMeta(null);
  const { hero, ready } = useHomeHero();
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <>
      {ready ? <Hero hero={hero} /> : <HeroPlaceholder />}
      {ready && (
        <ProductRow
          key={hero.key}
          {...hero.row}
          fallback={hero.row.filter.kind === "latest" ? null : <ProductRow {...HERO_PRESETS.novedades.row} />}
        />
      )}
      <CollectionsGrid featured={hero.key} />
      <JewelryBand />
      <HowToBuy />
    </>
  );
}
