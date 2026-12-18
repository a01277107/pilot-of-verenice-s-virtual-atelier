import { describe, expect, it } from "vitest";
import { DEFAULT_HOME_HERO, SUBTITLE_MAX, TITLE_MAX, heroImageSet, parseHomeHero, resolveFeatured } from "./homeHero";

describe("parseHomeHero", () => {
  it("usa el valor predeterminado con datos vacíos o inválidos", () => {
    expect(parseHomeHero(null)).toEqual(DEFAULT_HOME_HERO);
    expect(parseHomeHero("navidad")).toEqual(DEFAULT_HOME_HERO);
    expect(parseHomeHero({ featured: "verano" })).toEqual(DEFAULT_HOME_HERO);
  });

  it("conserva la elección y los textos personalizados", () => {
    const parsed = parseHomeHero({
      featured: "navidad",
      overrides: { navidad: { title: "  Brilla   estas fiestas ", subtitle: "Cenas y posadas" } },
    });
    expect(parsed).toEqual({
      featured: "navidad",
      overrides: { navidad: { title: "Brilla estas fiestas", subtitle: "Cenas y posadas" } },
    });
  });

  it("descarta temporadas desconocidas, textos vacíos y URLs que no son https", () => {
    const parsed = parseHomeHero({
      featured: "auto",
      overrides: {
        invierno: { title: "x" },
        novedades: { title: "   ", image_url: "http://inseguro.test/a.webp" },
        otono_invierno: { image_url: "javascript:alert(1)" },
        primavera_verano: { image_url: "https://x.supabase.co/storage/v1/object/public/products/a/full.webp" },
      },
    });
    expect(parsed.overrides).toEqual({
      primavera_verano: { image_url: "https://x.supabase.co/storage/v1/object/public/products/a/full.webp" },
    });
  });

  it("recorta textos demasiado largos", () => {
    const parsed = parseHomeHero({ overrides: { novedades: { title: "a".repeat(200), subtitle: "b".repeat(500) } } });
    expect(parsed.overrides.novedades?.title).toHaveLength(TITLE_MAX);
    expect(parsed.overrides.novedades?.subtitle).toHaveLength(SUBTITLE_MAX);
  });
});

describe("resolveFeatured", () => {
  it("automática: Navidad mientras esté activa, si no Novedades", () => {
    expect(resolveFeatured("auto", true)).toBe("navidad");
    expect(resolveFeatured("auto", false)).toBe("novedades");
  });

  it("respeta una temporada fija", () => {
    expect(resolveFeatured("otono_invierno", true)).toBe("otono_invierno");
    expect(resolveFeatured("primavera_verano", false)).toBe("primavera_verano");
  });

  it("no anuncia Navidad si la sección está oculta", () => {
    expect(resolveFeatured("navidad", false)).toBe("novedades");
    expect(resolveFeatured("navidad", true)).toBe("navidad");
  });
});

describe("heroImageSet", () => {
  it("usa la miniatura en el celular para fotos subidas por el panel", () => {
    expect(heroImageSet("https://x.test/p/abc/full.webp")).toEqual({
      src: "https://x.test/p/abc/full.webp",
      srcSet: "https://x.test/p/abc/thumb.webp 640w, https://x.test/p/abc/full.webp 1600w",
    });
  });

  it("deja tal cual las imágenes de un solo archivo", () => {
    expect(heroImageSet("https://x.test/foto.jpg")).toEqual({ src: "https://x.test/foto.jpg", srcSet: "" });
  });
});
