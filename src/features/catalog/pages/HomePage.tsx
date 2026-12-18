import { ArrowRight } from "lucide-react";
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
import { usePageMeta } from "@/lib/usePageMeta";
import { ButtonAnchor, ButtonLink, TextLink } from "@/ui/Button";
import { ProductCard } from "../components/ProductCard";
import { useCatalog } from "../hooks";

function LatestRow() {
  const { products, isLoading } = useCatalog(LATEST.filter, null, 8);
  if (!isLoading && products.length === 0) return null;

  return (
    <section aria-labelledby="recien-llegado" className="container mt-14 md:mt-24">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="kicker">Esta semana</p>
          <h2 id="recien-llegado" className="mt-2 text-3xl text-ink-900 md:text-4xl">
            Recién llegado
          </h2>
        </div>
        <TextLink to={LATEST.path} className="shrink-0 text-[0.9375rem]">
          Ver todo
        </TextLink>
      </div>
      {/* Carrusel deslizable en el celular, cuadrícula en pantallas grandes */}
      <div className="scrollbar-none -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto px-5 md:mx-0 md:grid md:grid-cols-4 md:gap-7 md:overflow-visible md:px-0">
        {isLoading
          ? Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="w-[44vw] shrink-0 md:w-auto">
                <div className="aspect-[4/5] animate-pulse bg-bone-200" />
              </div>
            ))
          : products.map((p, i) => (
              <div key={p.id} className="w-[44vw] shrink-0 snap-start md:w-auto">
                <ProductCard product={p} priority={i < 2} />
              </div>
            ))}
      </div>
    </section>
  );
}

function CollectionsList() {
  const { christmasEnabled } = useSiteSettings();
  const list = COLLECTIONS.filter((c) => !c.christmasOnly || christmasEnabled);

  return (
    <section aria-labelledby="colecciones" className="container mt-20 md:mt-28">
      <p className="kicker">Temporadas</p>
      <h2 id="colecciones" className="mt-2 text-3xl md:text-4xl">
        Colecciones
      </h2>
      <ol className="mt-8 border-b border-line">
        {list.map((c, i) => (
          <li key={c.path} className="border-t border-line">
            <Link to={c.path} className="group grid grid-cols-[2rem_1fr_6rem] items-start gap-4 py-5 md:grid-cols-[3rem_1fr_11rem] md:gap-8 md:py-7">
              <span className="tabular pt-2 font-serif text-sm text-gold-700 md:pt-3 md:text-base">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span>
                <span className="block font-serif text-2xl text-ink-900 transition-colors group-hover:text-wine-700 md:text-4xl">
                  {c.title}
                </span>
                <span className="mt-1.5 block text-[0.9375rem] text-ink-500 md:text-base">{c.blurb}</span>
                <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-wine-700">
                  Ver colección <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </span>
              {c.image && (
                <img
                  src={c.image.sm}
                  srcSet={`${c.image.sm} 400w, ${c.image.lg} 800w`}
                  sizes="(min-width: 768px) 176px, 96px"
                  alt=""
                  loading="lazy"
                  decoding="async"
                  width={400}
                  height={500}
                  className="aspect-[4/5] w-full bg-bone-200 object-cover"
                />
              )}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

function JewelryBand() {
  return (
    <section aria-labelledby="joyeria-home" className="mt-20 bg-wine-800 text-bone-100 md:mt-28">
      <div className="container grid items-center gap-10 py-14 md:grid-cols-12 md:py-20">
        <img
          src={jewelrySm}
          srcSet={`${jewelrySm} 640w, ${jewelryLg} 1200w`}
          sizes="(min-width: 768px) 50vw, 100vw"
          alt="Collares, aretes y anillo en oro sobre seda color hueso"
          loading="lazy"
          decoding="async"
          width={1200}
          height={900}
          className="aspect-[4/3] w-full object-cover md:col-span-6"
        />
        <div className="md:col-span-5 md:col-start-8">
          <p className="kicker text-gold-300!">Joyería en oro y plata</p>
          <h2 id="joyeria-home" className="mt-3 text-[2.25rem] text-bone-50 md:text-5xl">
            Piezas que se eligen <em className="text-gold-300">en persona</em>
          </h2>
          <p className="mt-4 max-w-md text-bone-100/90">
            La joyería no se vende en línea: Verenice te lleva la colección a casa para que la veas, la pruebes y
            elijas con calma.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <ButtonAnchor variant="onWine" href={buildWhatsAppUrl(jewelryVisitMessage())}>
              Agendar una visita
            </ButtonAnchor>
            <Link to="/joyeria" className="text-[0.9375rem] text-bone-50 underline decoration-gold-400 underline-offset-[5px]">
              Ver piezas
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

const STEPS = [
  { title: "Elige tus piezas", text: "Escoge talla y color. Tu bolsa se guarda en este celular aunque cierres la página." },
  { title: "Envía tu pedido", text: "Deja tu nombre y dirección. Separamos las piezas en cuanto lo recibimos." },
  { title: "Confirma por WhatsApp", text: `Se abre un chat con ${SITE.owner} para acordar el pago y la entrega.` },
];

function HowToBuy() {
  return (
    <section id="como-comprar" aria-labelledby="como-comprar-titulo" className="container mt-20 scroll-mt-24 md:mt-28">
      <div className="grid gap-10 md:grid-cols-12">
        <div className="md:col-span-4">
          <p className="kicker">Sin registro ni pagos en línea</p>
          <h2 id="como-comprar-titulo" className="mt-2 text-3xl md:text-4xl">
            Cómo comprar
          </h2>
        </div>
        <ol className="grid gap-8 sm:grid-cols-3 md:col-span-8">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <span className="font-serif text-4xl text-gold-500 italic">{i + 1}</span>
              <span className="rule-gold mt-3" />
              <h3 className="mt-4 font-sans text-base font-semibold text-ink-900">{s.title}</h3>
              <p className="mt-1.5 text-[0.9375rem] text-ink-500">{s.text}</p>
            </li>
          ))}
        </ol>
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
      <section className="container grid gap-10 pt-10 md:grid-cols-12 md:items-center md:pt-16">
        <div className="md:col-span-6 lg:col-span-5">
          <p className="kicker">La boutique de {SITE.owner}</p>
          <h1 className="mt-4 text-[2.75rem] leading-[1.02] text-wine-700 sm:text-6xl lg:text-[4.25rem]">
            Ropa elegida a mano, <em className="text-ink-900">para tu día a día.</em>
          </h1>
          <p className="mt-6 max-w-md text-lg text-ink-700">
            Cada temporada Verenice escoge pocas piezas, con buena tela y buen corte. Pides aquí y lo confirmas con
            ella por WhatsApp.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-4">
            <ButtonLink to={LATEST.path} size="lg">
              Ver lo nuevo
            </ButtonLink>
            <TextLink to="/#como-comprar">¿Cómo comprar?</TextLink>
          </div>
        </div>
        <figure className="hidden md:col-span-6 md:col-start-7 md:block lg:col-span-6 lg:col-start-7">
          <img
            src={portraitLg}
            srcSet={`${portraitSm} 480w, ${portraitLg} 860w`}
            sizes="(min-width: 768px) 46vw, 0px"
            alt="Clienta sonriendo con suéter de punto color hueso y collares dorados"
            width={860}
            height={1075}
            fetchPriority="high"
            decoding="async"
            className="aspect-[4/5] w-full bg-bone-200 object-cover"
          />
        </figure>
      </section>

      <LatestRow />
      <CollectionsList />
      <JewelryBand />
      <HowToBuy />
    </>
  );
}
