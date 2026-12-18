import { ArrowRight, MessageCircle, Send, ShoppingBag } from "lucide-react";
import { useEffect } from "react";
import { Link, useLocation } from "react-router";
import portraitLg from "@/assets/img/home-portrait-860.webp";
import portraitSm from "@/assets/img/home-portrait-480.webp";
import jewelryLg from "@/assets/img/jewelry-1200.webp";
import jewelrySm from "@/assets/img/jewelry-640.webp";
import { COLLECTIONS, LATEST } from "@/config/navigation";
import { SITE, buildWhatsAppUrl } from "@/config/site";
import { jewelryVisitMessage } from "@/features/checkout/whatsappMessage";
import { useSiteSettings } from "@/features/settings/useSiteSettings";
import { cx } from "@/lib/cx";
import { usePageMeta } from "@/lib/usePageMeta";
import { ButtonAnchor, ButtonLink, TextLink } from "@/ui/Button";
import { ProductCard } from "../components/ProductCard";
import { useCatalog } from "../hooks";

function Hero() {
  return (
    // En el celular la foto ocupa todo el ancho y el texto va encima; en pantallas grandes, lado a lado.
    <section className="relative md:container md:grid md:grid-cols-12 md:items-center md:gap-10 md:pt-12">
      <div className="absolute inset-x-0 bottom-0 z-10 px-5 pb-8 md:static md:col-span-5 md:p-0">
        <p className="kicker text-bone-100! md:text-gold-700!">La boutique de {SITE.owner}</p>
        <h1 className="mt-3 text-[2.75rem] leading-[1.02] text-bone-50 md:text-6xl md:text-wine-700">Nueva colección</h1>
        <p className="mt-4 hidden max-w-sm text-lg text-ink-700 md:block">
          Pocas piezas por temporada, con buena tela y buen corte. Pides aquí y lo confirmas con Verenice por WhatsApp.
        </p>
        {/* Crema sobre la foto en el celular; vino sobre el fondo hueso en pantallas grandes. */}
        <ButtonLink
          to={LATEST.path}
          size="lg"
          variant="cream"
          className="mt-6 md:mt-8 md:bg-wine-700 md:text-bone-50 md:hover:bg-wine-800"
        >
          Ver catálogo
        </ButtonLink>
      </div>
      <figure className="relative md:col-span-6 md:col-start-7">
        <img
          src={portraitLg}
          srcSet={`${portraitSm} 480w, ${portraitLg} 860w`}
          sizes="(min-width: 768px) 46vw, 100vw"
          alt="Clienta sonriendo con suéter de punto color hueso y collares dorados"
          width={860}
          height={1075}
          fetchPriority="high"
          decoding="async"
          className="aspect-[4/5] w-full bg-bone-200 object-cover md:rounded-xl"
        />
        {/* Degradado solo en la parte baja, para que el título se lea sobre la foto. */}
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-ink-900/75 via-ink-900/30 to-transparent md:hidden"
        />
      </figure>
    </section>
  );
}

function LatestRow() {
  const { products, isLoading } = useCatalog(LATEST.filter, null, 4);
  if (!isLoading && products.length === 0) return null;

  return (
    <section aria-labelledby="recien-llegado" className="container mt-10 md:mt-20">
      <div className="mb-5 flex items-baseline justify-between gap-4">
        <h2 id="recien-llegado" className="text-2xl text-ink-900 md:text-4xl">
          Recién llegado
        </h2>
        <TextLink to={LATEST.path} className="shrink-0 text-sm">
          Ver todo
        </TextLink>
      </div>
      {/* Carrusel deslizable en el celular, cuadrícula en pantallas grandes */}
      <div className="scrollbar-none -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-4 md:gap-7 md:overflow-visible md:px-0">
        {isLoading
          ? Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="w-[62vw] max-w-64 shrink-0 md:w-auto md:max-w-none">
                <div className="aspect-[4/5] animate-pulse rounded-xl bg-bone-200" />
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

function CollectionsGrid() {
  const { christmasEnabled } = useSiteSettings();
  const list = COLLECTIONS.filter((c) => !c.christmasOnly || christmasEnabled);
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
                <div className="overflow-hidden rounded-xl bg-bone-200">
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
          <p className="kicker text-gold-300!">Joyería en oro y plata</p>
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
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <>
      <Hero />
      <LatestRow />
      <CollectionsGrid />
      <JewelryBand />
      <HowToBuy />
    </>
  );
}
