/** Orden natural de tallas (mexicanas e internacionales), luego numéricas. */
const ORDER = ["XXS", "XS", "XCH", "CH", "S", "M", "G", "L", "XG", "XL", "XXG", "XXL", "XXXL", "UNICA"];

const normalize = (s: string) =>
  s
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

export function compareSizes(a: string, b: string): number {
  const na = normalize(a);
  const nb = normalize(b);
  const ia = ORDER.indexOf(na);
  const ib = ORDER.indexOf(nb);
  if (ia !== -1 && ib !== -1) return ia - ib;
  const numA = Number.parseFloat(na);
  const numB = Number.parseFloat(nb);
  if (!Number.isNaN(numA) && !Number.isNaN(numB)) return numA - numB;
  if (ia !== -1) return -1;
  if (ib !== -1) return 1;
  return na.localeCompare(nb, "es", { numeric: true });
}
