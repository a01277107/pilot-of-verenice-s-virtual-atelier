import { CATEGORY_LABELS, SEASON_LABELS, type ProductCategory, type Season } from "@/types/shop";

/**
 * Lectura y validación de la hoja de carga por lote. Una fila por variante;
 * las filas con el mismo código forman un producto. Todo esto se vuelve a
 * validar en el servidor (import_products): aquí solo es para la vista previa.
 */

export const MAX_IMPORT_ROWS = 500;
const MAX_PRICE = 99_999_999.99;
const MAX_STOCK = 100_000;

export const COLUMNS = [
  "codigo", "titulo", "descripcion", "precio", "categoria", "temporada",
  "joyeria", "navidad", "talla", "color", "stock",
] as const;
type Column = (typeof COLUMNS)[number];
const REQUIRED: Column[] = ["codigo", "titulo", "precio", "categoria", "talla", "color", "stock"];

export const CATEGORIES = Object.keys(CATEGORY_LABELS) as ProductCategory[];
export const SEASONS = Object.keys(SEASON_LABELS) as Season[];

export type Cell = string | number | boolean | Date | null | undefined;

/** Lo que recibe import_products: una fila por variante, ya normalizada. */
export interface ImportPayloadRow {
  sku: string;
  title: string;
  description: string | null;
  price: number;
  category: ProductCategory;
  season: Season | null;
  is_jewelry: boolean;
  is_christmas: boolean;
  size: string;
  color: string;
  stock: number;
}

export interface PreviewRow {
  /** Número de fila en la hoja, como lo ve la usuaria en Excel. */
  line: number;
  size: string;
  color: string;
  stock: string;
  errors: string[];
}

export interface PreviewGroup {
  sku: string;
  title: string;
  price: number | null;
  category: ProductCategory | null;
  season: Season | null;
  isJewelry: boolean;
  isChristmas: boolean;
  rows: PreviewRow[];
  errorCount: number;
}

export interface ImportPreview {
  groups: PreviewGroup[];
  /** Problemas del archivo completo (encabezados, tamaño). */
  fileErrors: string[];
  rowCount: number;
  errorCount: number;
  /** Solo existe si no hay ningún error. */
  payload: ImportPayloadRow[] | null;
}

/* ---------------------------------------------------------------- Normalización */

/** Minúsculas, sin acentos ni espacios repetidos: "  Categoría " → "categoria". */
export const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

const text = (v: Cell): string => {
  if (v == null) return "";
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "";
  if (typeof v === "boolean") return v ? "sí" : "no";
  return v.replace(/\s+/g, " ").trim();
};

/** Acepta 690.5, "690,50", "$1,200.00" y "1200". Devuelve NaN si no es un número. */
export function parsePrice(v: Cell): number {
  if (typeof v === "number") return v;
  let s = text(v).replace(/[$\s]/g, "");
  if (!s) return Number.NaN;
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "");
  else s = s.replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : Number.NaN;
}

function parseStock(v: Cell): number {
  if (typeof v === "number") return v;
  const s = text(v);
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : Number.NaN;
}

const YES = new Set(["si", "s", "yes", "y", "true", "verdadero", "1", "x"]);
const NO = new Set(["no", "n", "false", "falso", "0", ""]);

function parseYesNo(v: Cell): boolean | null {
  if (typeof v === "boolean") return v;
  const s = fold(text(v));
  if (YES.has(s)) return true;
  if (NO.has(s)) return false;
  return null;
}

/** Acepta el valor del enum o su nombre visible ("Joyería Oro", "Otoño / Invierno"). */
function matchEnum<T extends string>(raw: string, values: readonly T[], labels: Record<T, string>): T | null {
  const s = fold(raw).replace(/\s*\/\s*/g, "/");
  return values.find((v) => v === s || fold(labels[v]).replace(/\s*\/\s*/g, "/") === s) ?? null;
}

export const normalizeSku = (raw: string) => raw.trim().toUpperCase();
const SKU_PATTERN = /^[A-Z0-9][A-Z0-9._-]{0,39}$/;

/* ----------------------------------------------------------------------- Lectura */

/** Busca la fila de encabezados y devuelve el índice de cada columna conocida. */
function findHeader(table: Cell[][]) {
  const at = table.findIndex((r) => r.some((c) => text(c) !== ""));
  if (at === -1) return null;
  const index: Partial<Record<Column, number>> = {};
  table[at].forEach((c, i) => {
    const name = fold(text(c)).replace(/[^a-z]/g, "") as Column;
    if (COLUMNS.includes(name) && index[name] === undefined) index[name] = i;
  });
  return { at, index };
}

interface RawRow {
  line: number;
  get: (c: Column) => Cell;
}

/** Convierte la hoja (filas × celdas) en la vista previa con sus errores. */
export function parseImportTable(table: Cell[][]): ImportPreview {
  const empty = (fileErrors: string[]): ImportPreview => ({ groups: [], fileErrors, rowCount: 0, errorCount: fileErrors.length, payload: null });

  const header = findHeader(table);
  if (!header) return empty(["El archivo está vacío."]);
  const missing = REQUIRED.filter((c) => header.index[c] === undefined);
  if (missing.length > 0) {
    return empty([`Faltan columnas: ${missing.join(", ")}. Descarga la plantilla para ver el formato.`]);
  }

  const rows: RawRow[] = [];
  for (let i = header.at + 1; i < table.length; i++) {
    const cells = table[i];
    if (!cells.some((c) => text(c) !== "")) continue;
    rows.push({ line: i + 1, get: (c) => (header.index[c] === undefined ? null : cells[header.index[c]!]) });
  }
  if (rows.length === 0) return empty(["La hoja no tiene filas de productos."]);
  if (rows.length > MAX_IMPORT_ROWS) {
    return empty([`El archivo tiene ${rows.length} filas; el máximo por carga es ${MAX_IMPORT_ROWS}. Divídelo en varios archivos.`]);
  }

  // Agrupar por código, conservando el orden del archivo.
  const byCode = new Map<string, RawRow[]>();
  for (const r of rows) {
    const sku = normalizeSku(text(r.get("codigo")));
    byCode.set(sku, [...(byCode.get(sku) ?? []), r]);
  }

  const groups: PreviewGroup[] = [];
  const payload: ImportPayloadRow[] = [];
  for (const [sku, raw] of byCode) {
    const { group, rows: valid } = parseGroup(sku, raw);
    groups.push(group);
    payload.push(...valid);
  }

  const errorCount = groups.reduce((n, g) => n + g.errorCount, 0);
  return { groups, fileErrors: [], rowCount: rows.length, errorCount, payload: errorCount === 0 ? payload : null };
}

/** Valida las filas de un código. Los datos del producto salen de la primera fila. */
function parseGroup(sku: string, raw: RawRow[]): { group: PreviewGroup; rows: ImportPayloadRow[] } {
  const [first] = raw;
  const firstErrors: string[] = [];

  if (!sku) firstErrors.push("Falta el código.");
  else if (!SKU_PATTERN.test(sku)) firstErrors.push("Código inválido: usa letras, números, guion, punto o guion bajo (máx. 40).");

  const title = text(first.get("titulo"));
  if (title.length < 2) firstErrors.push("Falta el título.");
  else if (title.length > 200) firstErrors.push("Título demasiado largo (máx. 200).");

  const description = text(first.get("descripcion"));
  if (description.length > 5000) firstErrors.push("Descripción demasiado larga (máx. 5000).");

  const isJewelry = parseYesNo(first.get("joyeria"));
  if (isJewelry === null) firstErrors.push("Joyería debe ser «sí» o «no».");
  const isChristmas = parseYesNo(first.get("navidad"));
  if (isChristmas === null) firstErrors.push("Navidad debe ser «sí» o «no».");

  const priceRaw = first.get("precio");
  const price = parsePrice(priceRaw);
  if (text(priceRaw) === "") firstErrors.push("Falta el precio.");
  else if (!Number.isFinite(price)) firstErrors.push("El precio no es un número.");
  else if (price < 0) firstErrors.push("El precio no puede ser negativo.");
  else if (price === 0 && !isJewelry) firstErrors.push("El precio debe ser mayor a 0.");
  else if (price > MAX_PRICE) firstErrors.push("El precio es demasiado alto.");

  const categoryRaw = text(first.get("categoria"));
  const category = matchEnum(categoryRaw, CATEGORIES, CATEGORY_LABELS);
  if (!categoryRaw) firstErrors.push("Falta la categoría.");
  else if (!category) firstErrors.push(`Categoría «${categoryRaw}» no válida.`);

  const seasonRaw = text(first.get("temporada"));
  const season = seasonRaw ? matchEnum(seasonRaw, SEASONS, SEASON_LABELS) : null;
  if (seasonRaw && !season) firstErrors.push(`Temporada «${seasonRaw}» no válida.`);

  if (category && isJewelry !== null && isJewelry !== category.startsWith("joyeria")) {
    firstErrors.push(isJewelry ? "Para joyería la categoría es joyeria_oro o joyeria_plata." : "Esa categoría es de joyería: marca joyería «sí».");
  }
  if (isJewelry && (season || isChristmas)) firstErrors.push("La joyería no lleva temporada ni navidad.");

  // En las filas siguientes, una celda vacía significa «igual que la primera fila».
  const conflicts = (r: RawRow): string[] => {
    const out: string[] = [];
    const differs = (col: Column, same: (v: Cell) => boolean, label: string) => {
      const v = r.get(col);
      if (text(v) !== "" && !same(v)) out.push(`${label} distinto al de la primera fila del código.`);
    };
    differs("titulo", (v) => fold(text(v)) === fold(title), "Título");
    differs("descripcion", (v) => text(v) === description, "Descripción");
    differs("precio", (v) => parsePrice(v) === price, "Precio");
    differs("categoria", (v) => matchEnum(text(v), CATEGORIES, CATEGORY_LABELS) === category, "Categoría");
    differs("temporada", (v) => matchEnum(text(v), SEASONS, SEASON_LABELS) === season, "Temporada");
    differs("joyeria", (v) => parseYesNo(v) === isJewelry, "Joyería");
    differs("navidad", (v) => parseYesNo(v) === isChristmas, "Navidad");
    return out;
  };

  const seen = new Set<string>();
  const valid: ImportPayloadRow[] = [];
  const previewRows: PreviewRow[] = raw.map((r, i) => {
    const errors = i === 0 ? [...firstErrors] : conflicts(r);
    const size = text(r.get("talla"));
    const color = text(r.get("color"));
    const stockRaw = r.get("stock");
    const stock = parseStock(stockRaw);

    if (!size) errors.push("Falta la talla.");
    else if (size.length > 30) errors.push("Talla demasiado larga (máx. 30).");
    if (!color) errors.push("Falta el color.");
    else if (color.length > 50) errors.push("Color demasiado largo (máx. 50).");
    if (text(stockRaw) === "") errors.push("Falta el stock.");
    else if (!Number.isInteger(stock)) errors.push("El stock debe ser un número entero.");
    else if (stock < 0) errors.push("El stock no puede ser negativo.");
    else if (stock > MAX_STOCK) errors.push("El stock es demasiado alto.");

    if (size && color) {
      const key = `${fold(size)}|${fold(color)}`;
      if (seen.has(key)) errors.push(`La combinación ${size} / ${color} está repetida en este código.`);
      seen.add(key);
    }

    if (errors.length === 0 && firstErrors.length === 0) {
      valid.push({
        sku,
        title,
        description: description || null,
        price: Math.round(price * 100) / 100,
        category: category!,
        season,
        is_jewelry: isJewelry!,
        is_christmas: isChristmas!,
        size,
        color,
        stock,
      });
    }
    return { line: r.line, size, color, stock: text(stockRaw), errors };
  });

  return {
    group: {
      sku,
      title,
      price: Number.isFinite(price) ? price : null,
      category,
      season,
      isJewelry: isJewelry ?? false,
      isChristmas: isChristmas ?? false,
      rows: previewRows,
      errorCount: previewRows.reduce((n, r) => n + r.errors.length, 0),
    },
    rows: valid,
  };
}

/* ------------------------------------------------------------------------- CSV */

/** CSV de Excel: separador «,» o «;» (Excel en español usa «;»), comillas dobles. */
export function parseCsv(input: string): string[][] {
  const src = input.replace(/^\uFEFF/, "");
  const firstLine = src.slice(0, src.search(/\r?\n|$/));
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"' && field === "") quoted = true;
    else if (ch === sep) {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += ch;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** UTF-8 si es válido; si no, Windows-1252 (el «CSV» normal de Excel en Windows). */
export function decodeCsv(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/* ------------------------------------------------------------------- Plantilla */

export const TEMPLATE_EXAMPLE: Cell[][] = [
  ["VB-001", "Blusa de lino", "Manga corta, corte recto", 690, "blusas", "primavera_verano", "no", "no", "CH", "Hueso", 3],
  ["VB-001", "", "", "", "", "", "", "", "M", "Hueso", 2],
];

/** Hoja «Valores válidos»: valor que se escribe y su nombre en la tienda. */
export function validValuesTable(): Cell[][] {
  const rows = Math.max(CATEGORIES.length, SEASONS.length, 2);
  const out: Cell[][] = [["categoria", "nombre", "", "temporada", "nombre", "", "joyeria / navidad"]];
  for (let i = 0; i < rows; i++) {
    const c = CATEGORIES[i];
    const s = SEASONS[i];
    out.push([
      c ?? "", c ? CATEGORY_LABELS[c] : "", "",
      s ?? (i === SEASONS.length ? "(vacío)" : ""), s ? SEASON_LABELS[s] : i === SEASONS.length ? "Sin temporada" : "", "",
      ["sí", "no (o vacío)"][i] ?? "",
    ]);
  }
  return out;
}

/* --------------------------------------------------------------------- Resumen */

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** «12 productos y 38 variantes creados, 2 códigos ya existían: VB-001, VB-007» */
export function importSummary(r: { products: number; variants: number; skipped: string[] }): string {
  const created =
    r.products === 0
      ? "No se creó ningún producto"
      : `${plural(r.products, "producto", "productos")} y ${plural(r.variants, "variante", "variantes")} creados`;
  if (r.skipped.length === 0) return created;
  const existed = r.skipped.length === 1 ? "1 código ya existía" : `${r.skipped.length} códigos ya existían`;
  return `${created}, ${existed}: ${r.skipped.join(", ")}`;
}
