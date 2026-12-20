import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { HERO_PRESETS } from "@/config/heroPresets";
import {
  HERO_KEYS,
  SUBTITLE_MAX,
  TITLE_MAX,
  heroImageSet,
  resolveFeatured,
  type FeaturedChoice,
  type HeroKey,
  type HeroOverride,
  type HomeHeroSetting,
} from "@/features/settings/homeHero";
import { useSiteSettings } from "@/features/settings/useSiteSettings";
import { cx } from "@/lib/cx";
import { deleteProductImages } from "@/lib/images/storage";
import { Button } from "@/ui/Button";
import { Field, Input, Textarea } from "@/ui/Field";
import { AdminPageHeader } from "../AdminLayout";
import { ImageSlot } from "../products/ImageSlot";
import { useSaveHomeHero } from "./useSaveHomeHero";

const CHOICES: { value: FeaturedChoice; label: string; description: (christmasEnabled: boolean) => string }[] = [
  {
    value: "auto",
    label: "Automática",
    description: () => "Edición Navideña mientras la sección Navidad esté activa; el resto del año, Novedades.",
  },
  { value: "novedades", label: "Novedades", description: () => "Lo más reciente de todas las temporadas." },
  { value: "primavera_verano", label: "Primavera / Verano", description: () => "Telas ligeras y vestidos." },
  { value: "otono_invierno", label: "Otoño / Invierno", description: () => "Tejidos, capas y abrigo." },
  {
    value: "navidad",
    label: "Edición Navideña",
    description: (on) =>
      on
        ? "La tienda se viste de Navidad: portada vino, detalles dorados y piezas de fiesta primero."
        : "La sección Navidad está oculta: mientras no la actives, la tienda mostrará Novedades.",
  },
];

const imagesOf = (s: HomeHeroSetting) =>
  Object.values(s.overrides)
    .map((o) => o?.image_url)
    .filter((u): u is string => Boolean(u));

/** Vista del celular: así se verá la portada sobre la foto. */
function HeroPreview({ heroKey, override }: { heroKey: HeroKey; override: HeroOverride }) {
  const preset = HERO_PRESETS[heroKey];
  const festive = preset.tone === "festive";
  const image = override.image_url ? heroImageSet(override.image_url) : preset.image;
  return (
    <figure>
      <div className="relative mx-auto w-full max-w-[17rem] overflow-hidden rounded-xl bg-bone-200 shadow-sm">
        <img
          src={image.src}
          srcSet={image.srcSet || undefined}
          sizes="272px"
          alt=""
          className="aspect-[4/5] w-full object-cover"
        />
        <div
          className={cx(
            "absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t to-transparent",
            festive ? "from-wine-950/85 via-wine-950/35" : "from-ink-900/75 via-ink-900/30",
          )}
        />
        <div className="absolute inset-x-0 bottom-0 p-4">
          <p className="text-[0.625rem] font-semibold tracking-[0.14em] text-bone-100 uppercase">{preset.kicker}</p>
          <p className="mt-1.5 font-serif text-2xl leading-[1.05] text-bone-50">{override.title || preset.title}</p>
          <span className="mt-3 inline-block rounded-lg bg-cream px-4 py-2 text-xs font-medium tracking-wide text-wine-950">
            {preset.cta.label}
          </span>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs text-ink-500">Así se ve en el celular</figcaption>
    </figure>
  );
}

function HomeSettingsForm({ initial, christmasEnabled }: { initial: HomeHeroSetting; christmasEnabled: boolean }) {
  const save = useSaveHomeHero();
  const [draft, setDraft] = useState(initial);
  const live = resolveFeatured(draft.featured, christmasEnabled);
  const [editing, setEditing] = useState<HeroKey>(live);
  const override = draft.overrides[editing] ?? {};
  const preset = HERO_PRESETS[editing];

  // Fotos subidas en esta visita: las que no se guarden se borran al salir.
  const saved = useRef(imagesOf(initial));
  const uploaded = useRef<string[]>([]);
  useEffect(() => () => void deleteProductImages(uploaded.current).catch(() => {}), []);

  const setOverride = (patch: HeroOverride) =>
    setDraft((d) => ({ ...d, overrides: { ...d.overrides, [editing]: { ...d.overrides[editing], ...patch } } }));

  const resetOverride = () =>
    setDraft((d) => {
      const overrides = { ...d.overrides };
      delete overrides[editing];
      return { ...d, overrides };
    });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate(draft, {
      onSuccess: (clean) => {
        const inUse = new Set(imagesOf(clean));
        deleteProductImages([...saved.current, ...uploaded.current].filter((u) => !inUse.has(u))).catch(() => {});
        saved.current = [...inUse];
        uploaded.current = [];
        toast.success("Portada actualizada");
      },
      onError: () => toast.error("No se pudo guardar la portada"),
    });
  };

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-10 md:grid-cols-12">
      <div className="min-w-0 space-y-10 md:col-span-7">
        <fieldset>
          <legend className="text-xl text-ink-900">Temporada principal</legend>
          <p className="mt-1 text-sm text-ink-500">
            Define la portada grande del inicio y las piezas que aparecen justo debajo.
          </p>
          <div className="mt-4 space-y-2">
            {CHOICES.map((c) => (
              <label
                key={c.value}
                className={cx(
                  "flex cursor-pointer items-start gap-3 rounded-xl border bg-bone-50 p-4 transition-colors",
                  draft.featured === c.value ? "border-wine-700 ring-1 ring-wine-700" : "border-line hover:border-wine-600/60",
                )}
              >
                <input
                  type="radio"
                  name="featured"
                  value={c.value}
                  checked={draft.featured === c.value}
                  onChange={() => {
                    setDraft((d) => ({ ...d, featured: c.value }));
                    setEditing(resolveFeatured(c.value, christmasEnabled));
                  }}
                  className="mt-1 accent-wine-700"
                />
                <span>
                  <span className="block font-medium text-ink-900">{c.label}</span>
                  <span
                    className={cx(
                      "block text-sm",
                      c.value === "navidad" && !christmasEnabled ? "text-gold-700" : "text-ink-500",
                    )}
                  >
                    {c.description(christmasEnabled)}
                  </span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-3 text-sm text-ink-700">
            Ahora la tienda muestra: <span className="font-medium text-wine-700">{HERO_PRESETS[live].label}</span>
          </p>
        </fieldset>

        <section aria-labelledby="portada-titulo">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="portada-titulo" className="text-xl text-ink-900">
                Portada
              </h2>
              <p className="mt-1 text-sm text-ink-500">Cada temporada guarda su propia portada; deja vacío para usar la original.</p>
            </div>
            {draft.overrides[editing] && (
              <button
                type="button"
                onClick={resetOverride}
                className="inline-flex items-center gap-1.5 text-sm text-ink-500 hover:text-wine-700"
              >
                <RotateCcw className="size-3.5" /> Volver a la original
              </button>
            )}
          </div>

          <div role="tablist" aria-label="Temporada a editar" className="scrollbar-none mt-4 flex gap-2 overflow-x-auto">
            {HERO_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={editing === key}
                onClick={() => setEditing(key)}
                className={cx(
                  "h-9 shrink-0 rounded-lg border px-3 text-sm",
                  editing === key ? "border-wine-700 bg-wine-700 text-bone-50" : "border-line bg-bone-50 text-ink-700",
                )}
              >
                {HERO_PRESETS[key].label}
                {key === live && <span className="ml-1.5 text-xs opacity-80">· en vivo</span>}
              </button>
            ))}
          </div>

          <div className="mt-6 space-y-5">
            <Field label="Título" hint={`Hasta ${TITLE_MAX} caracteres. Corto se lee mejor sobre la foto.`} optional>
              {(a) => (
                <Input
                  {...a}
                  maxLength={TITLE_MAX}
                  placeholder={preset.title}
                  value={override.title ?? ""}
                  onChange={(e) => setOverride({ title: e.target.value })}
                />
              )}
            </Field>
            <Field label="Texto" hint="Se muestra junto a la foto en computadora." optional>
              {(a) => (
                <Textarea
                  {...a}
                  maxLength={SUBTITLE_MAX}
                  placeholder={preset.subtitle}
                  value={override.subtitle ?? ""}
                  onChange={(e) => setOverride({ subtitle: e.target.value })}
                />
              )}
            </Field>
            <ImageSlot
              label="Foto de portada"
              hint="Vertical (4:5) se ve mejor. Si no subes una, se usa la foto de la temporada."
              value={override.image_url ?? null}
              onChange={(url) => setOverride({ image_url: url ?? undefined })}
              onUploaded={(url) => uploaded.current.push(url)}
            />
          </div>
        </section>
      </div>

      <aside className="min-w-0 md:col-span-5">
        <div className="md:sticky md:top-32">
          <HeroPreview heroKey={editing} override={override} />
          <div className="mt-6 flex flex-col gap-3">
            <Button type="submit" size="lg" block disabled={save.isPending}>
              {save.isPending ? "Guardando…" : "Guardar portada"}
            </Button>
            <a href="/" target="_blank" rel="noopener noreferrer" className="text-center text-sm text-ink-500 underline underline-offset-4 hover:text-wine-700">
              Ver la tienda
            </a>
          </div>
        </div>
      </aside>
    </form>
  );
}

export default function HomeSettingsPage() {
  const { data, isPending, isError, christmasEnabled } = useSiteSettings();
  return (
    <>
      <AdminPageHeader title="Inicio de la tienda" />
      {isPending ? (
        <div className="h-96 animate-pulse rounded-xl bg-bone-200" aria-busy="true" />
      ) : isError || !data ? (
        <p className="text-ink-500">No pudimos cargar los ajustes. Recarga la página.</p>
      ) : (
        <HomeSettingsForm initial={data.homeHero} christmasEnabled={christmasEnabled} />
      )}
    </>
  );
}
