import { describe, expect, it } from "vitest";
import { emptyProductForm, newVariantRow, parseProductForm, type ProductFormState } from "./productForm";

const valid = (): ProductFormState => ({
  ...emptyProductForm(),
  title: "  Blusa de lino ",
  price: "690.5",
  flat_image_url: "https://x/full.webp",
  variants: [{ ...newVariantRow("M", "Hueso"), stock: "3" }],
});

describe("parseProductForm", () => {
  it("normaliza un producto válido", () => {
    const { errors, value } = parseProductForm(valid());
    expect(errors).toEqual({});
    expect(value?.product.title).toBe("Blusa de lino");
    expect(value?.product.price).toBe(690.5);
    expect(value?.variants).toEqual([{ size: "M", color: "Hueso", stock: 3 }]);
  });

  it("exige nombre, precio, foto y al menos una variante", () => {
    const { errors } = parseProductForm({ ...emptyProductForm(), variants: [] });
    expect(Object.keys(errors).sort()).toEqual(["images", "price", "title", "variants"]);
  });

  it("detecta variantes repetidas sin importar mayúsculas", () => {
    const f = valid();
    f.variants.push({ ...newVariantRow("m", "hueso") });
    expect(parseProductForm(f).errors.variants).toMatch(/repetida/);
  });

  it("ignora filas vacías y stock negativo", () => {
    const f = valid();
    f.variants.push(newVariantRow(), { ...newVariantRow("G", "Vino"), stock: "-4" });
    expect(parseProductForm(f).value?.variants).toEqual([
      { size: "M", color: "Hueso", stock: 3 },
      { size: "G", color: "Vino", stock: 0 },
    ]);
  });

  it("la joyería no requiere precio ni variantes y no lleva temporada", () => {
    const { errors, value } = parseProductForm({ ...valid(), is_jewelry: true, price: "", variants: [], is_christmas: true });
    expect(errors).toEqual({});
    expect(value?.product.season).toBeNull();
    expect(value?.product.is_christmas).toBe(false);
  });
});
