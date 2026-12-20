import { describe, expect, it } from "vitest";
import { MAX_PER_ITEM, cartReducer, loadCart, sanitizeCart, type CartItem } from "./cartStore";

const item = (over: Partial<CartItem> = {}): CartItem => ({
  variant_id: "v1",
  product_id: "p1",
  product_title: "Blusa",
  size: "M",
  color: "Hueso",
  price: 450,
  quantity: 1,
  image: null,
  ...over,
});

describe("cartReducer", () => {
  it("agrega y suma cantidades de la misma variante", () => {
    let s = cartReducer([], { type: "add", item: item() });
    s = cartReducer(s, { type: "add", item: item({ quantity: 2 }) });
    expect(s).toHaveLength(1);
    expect(s[0].quantity).toBe(3);
  });

  it("no supera el stock conocido ni el límite del servidor", () => {
    let s = cartReducer([], { type: "add", item: item({ quantity: 5 }), max: 3 });
    expect(s[0].quantity).toBe(3);
    s = cartReducer(s, { type: "setQuantity", variantId: "v1", quantity: 999 });
    expect(s[0].quantity).toBe(MAX_PER_ITEM);
  });

  it("la cantidad mínima es 1", () => {
    const s = cartReducer([item({ quantity: 2 })], { type: "setQuantity", variantId: "v1", quantity: 0 });
    expect(s[0].quantity).toBe(1);
  });

  it("quita y vacía", () => {
    const s = cartReducer([item(), item({ variant_id: "v2" })], { type: "remove", variantId: "v1" });
    expect(s.map((i) => i.variant_id)).toEqual(["v2"]);
    expect(cartReducer(s, { type: "clear" })).toEqual([]);
  });
});

describe("sanitizeCart", () => {
  it("descarta basura, duplicados y valores inválidos", () => {
    const out = sanitizeCart([
      item(),
      item(), // duplicado
      { ...item({ variant_id: "v2" }), price: "abc" },
      { ...item({ variant_id: "v3" }), quantity: -1 },
      { variant_id: 4 },
      null,
      "x",
    ]);
    expect(out.map((i) => i.variant_id)).toEqual(["v1"]);
  });

  it("devuelve vacío si no es un arreglo", () => {
    expect(sanitizeCart({})).toEqual([]);
  });
});

describe("loadCart", () => {
  const memory = (data: Record<string, string>) => ({
    getItem: (k: string) => data[k] ?? null,
    removeItem: (k: string) => void delete data[k],
  });

  it("migra el carrito de la versión anterior", () => {
    const data: Record<string, string> = { vboutique_cart: JSON.stringify([item()]) };
    expect(loadCart(memory(data))).toHaveLength(1);
    expect(data.vboutique_cart).toBeUndefined();
  });

  it("tolera JSON dañado", () => {
    expect(loadCart(memory({ vb_cart_v2: "{oops" }))).toEqual([]);
  });
});
