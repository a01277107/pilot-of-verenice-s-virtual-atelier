import { CATEGORY_LABELS, SEASON_LABELS } from "@/types/shop";
import type { ReportOrder } from "../api";

export interface Breakdown {
  label: string;
  units: number;
  revenue: number;
  share: number;
}

export interface SalesSummary {
  totalSales: number;
  orders: number;
  avgTicket: number;
  units: number;
  topProducts: { title: string; units: number; revenue: number }[];
  byCategory: Breakdown[];
  bySeason: Breakdown[];
}

function breakdown(map: Map<string, { units: number; revenue: number }>, total: number): Breakdown[] {
  return [...map]
    .map(([label, v]) => ({ label, ...v, share: total > 0 ? v.revenue / total : 0 }))
    .sort((a, b) => b.revenue - a.revenue);
}

const add = (map: Map<string, { units: number; revenue: number }>, key: string, units: number, revenue: number) => {
  const cur = map.get(key) ?? { units: 0, revenue: 0 };
  map.set(key, { units: cur.units + units, revenue: cur.revenue + revenue });
};

export function summarizeSales(orders: ReportOrder[]): SalesSummary {
  const totalSales = orders.reduce((s, o) => s + o.total, 0);
  const products = new Map<string, { units: number; revenue: number }>();
  const categories = new Map<string, { units: number; revenue: number }>();
  const seasons = new Map<string, { units: number; revenue: number }>();
  let units = 0;
  let itemsRevenue = 0;

  for (const o of orders) {
    for (const i of o.items) {
      const revenue = i.quantity * i.unit_price;
      units += i.quantity;
      itemsRevenue += revenue;
      add(products, i.product_title, i.quantity, revenue);
      add(categories, i.category ? CATEGORY_LABELS[i.category] : "Sin categoría", i.quantity, revenue);
      add(seasons, i.season ? SEASON_LABELS[i.season] : "Sin temporada", i.quantity, revenue);
    }
  }

  return {
    totalSales,
    orders: orders.length,
    avgTicket: orders.length ? totalSales / orders.length : 0,
    units,
    topProducts: [...products]
      .map(([title, v]) => ({ title, ...v }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10),
    byCategory: breakdown(categories, itemsRevenue),
    bySeason: breakdown(seasons, itemsRevenue),
  };
}
