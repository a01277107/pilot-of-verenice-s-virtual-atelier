import { describe, expect, it } from "vitest";
import { summarizeSales } from "./summarize";

const orders = [
  {
    id: "o1",
    total: 1350,
    created_at: "2026-12-01T10:00:00Z",
    items: [
      { product_title: "Blusa", quantity: 2, unit_price: 450, category: "blusas" as const, season: "primavera_verano" as const },
      { product_title: "Falda", quantity: 1, unit_price: 450, category: "vestidos" as const, season: null },
    ],
  },
  {
    id: "o2",
    total: 450,
    created_at: "2026-12-02T10:00:00Z",
    items: [{ product_title: "Blusa", quantity: 1, unit_price: 450, category: null, season: null }],
  },
];

describe("summarizeSales", () => {
  const s = summarizeSales(orders);

  it("calcula indicadores", () => {
    expect(s.totalSales).toBe(1800);
    expect(s.orders).toBe(2);
    expect(s.avgTicket).toBe(900);
    expect(s.units).toBe(4);
  });

  it("ordena productos por ingresos", () => {
    expect(s.topProducts[0]).toEqual({ title: "Blusa", units: 3, revenue: 1350 });
  });

  it("agrupa por categoría y temporada con porcentaje", () => {
    expect(s.byCategory.map((c) => c.label)).toEqual(["Blusas", "Vestidos", "Sin categoría"]);
    expect(s.byCategory[0].share).toBeCloseTo(0.5);
    expect(s.bySeason.find((x) => x.label === "Sin temporada")?.units).toBe(2);
  });

  it("maneja un mes sin ventas", () => {
    expect(summarizeSales([])).toMatchObject({ totalSales: 0, orders: 0, avgTicket: 0, units: 0, topProducts: [] });
  });
});
