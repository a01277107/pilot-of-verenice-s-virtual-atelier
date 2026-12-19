import { describe, expect, it } from "vitest";
import { buildOrderMessage, parseServerOrder, shortOrderId } from "./whatsappMessage";

const order = parseServerOrder({
  order_id: "ac851308-2e63-41ad-bbac-2ff8f4dedf70",
  total: "1450.00",
  items: [
    { product_title: "Blusa lino", size: "M", color: "Hueso", quantity: 2, unit_price: 450 },
    { product_title: "Falda midi", size: "S", color: "Vino", quantity: 1, unit_price: 550 },
  ],
});

describe("buildOrderMessage", () => {
  const msg = buildOrderMessage(order, { name: "Ana López", address: "Calle 1, Centro", notes: "" });

  it("usa precios y total del servidor", () => {
    expect(msg).toContain("Blusa lino — talla M, Hueso ×2: $900");
    expect(msg).toContain("*Total: $1,450 MXN*");
  });

  it("incluye folio corto y datos de entrega", () => {
    expect(msg).toContain("folio AC851308");
    expect(msg).toContain("Entrega: Calle 1, Centro");
    expect(msg).not.toContain("Notas:");
  });

  it("pregunta solo por pago y envío, sin teléfono ni disponibilidad", () => {
    expect(msg).toContain("¿Me confirmas pago y envío?");
    expect(msg).not.toMatch(/disponibilidad|teléfono/i);
  });
});

describe("parseServerOrder", () => {
  it("rechaza respuestas incompletas", () => {
    expect(() => parseServerOrder(null)).toThrow();
    expect(() => parseServerOrder({ order_id: "x" })).toThrow();
  });

  it("normaliza el total a número", () => {
    expect(order.total).toBe(1450);
  });
});

describe("shortOrderId", () => {
  it("devuelve 8 caracteres en mayúsculas", () => {
    expect(shortOrderId("ac851308-2e63")).toBe("AC851308");
  });
});
