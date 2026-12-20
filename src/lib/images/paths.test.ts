import { describe, expect, it } from "vitest";
import { imagePaths, storagePathFromPublicUrl, storagePathsForImage, thumbUrlFor } from "./paths";

const BASE = "https://demo.supabase.co/storage/v1/object/public/products/";

describe("thumbUrlFor", () => {
  it("deriva la miniatura de una imagen nueva", () => {
    expect(thumbUrlFor(`${BASE}abc/full.webp`)).toBe(`${BASE}abc/thumb.webp`);
    expect(thumbUrlFor(`${BASE}abc/full.jpg?v=2`)).toBe(`${BASE}abc/thumb.jpg?v=2`);
  });

  it("deja igual las imágenes antiguas o externas", () => {
    expect(thumbUrlFor(`${BASE}0b1c.jpg`)).toBe(`${BASE}0b1c.jpg`);
    expect(thumbUrlFor("https://otro.com/full.webp.png")).toBe("https://otro.com/full.webp.png");
    expect(thumbUrlFor(null)).toBeNull();
  });
});

describe("storagePathFromPublicUrl", () => {
  it("extrae la ruta dentro del bucket", () => {
    expect(storagePathFromPublicUrl(`${BASE}abc/full.webp`, BASE)).toBe("abc/full.webp");
    expect(storagePathFromPublicUrl(`${BASE}abc/full.webp`, BASE.slice(0, -1))).toBe("abc/full.webp");
  });

  it("rechaza URLs ajenas o con ..", () => {
    expect(storagePathFromPublicUrl("https://evil.com/products/abc.webp", BASE)).toBeNull();
    expect(storagePathFromPublicUrl(`${BASE}../secret`, BASE)).toBeNull();
  });
});

describe("storagePathsForImage", () => {
  it("incluye la miniatura en imágenes nuevas", () => {
    expect(storagePathsForImage(`${BASE}abc/full.webp`, BASE)).toEqual(["abc/full.webp", "abc/thumb.webp"]);
  });

  it("solo el archivo en imágenes antiguas", () => {
    expect(storagePathsForImage(`${BASE}old.jpg`, BASE)).toEqual(["old.jpg"]);
  });
});

describe("imagePaths", () => {
  it("agrupa los tamaños en una carpeta por imagen", () => {
    expect(imagePaths("abc", "webp")).toEqual({ full: "abc/full.webp", thumb: "abc/thumb.webp" });
  });
});
