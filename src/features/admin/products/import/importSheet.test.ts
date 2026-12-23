import readXlsxFile from "read-excel-file/universal-single-thread";
import writeXlsxFile from "write-excel-file/universal-single-thread";
import { describe, expect, it } from "vitest";
import {
  COLUMNS,
  MAX_IMPORT_ROWS,
  TEMPLATE_EXAMPLE,
  decodeCsv,
  importSummary,
  parseCsv,
  parseImportTable,
  parsePrice,
  validValuesTable,
  type Cell,
} from "./importSheet";

const HEADER: Cell[] = [...COLUMNS];
type Row = Partial<Record<(typeof COLUMNS)[number], Cell>>;
const row = (r: Row): Cell[] => COLUMNS.map((c) => r[c] ?? null);
const blusa = (extra: Row = {}): Cell[] =>
  row({ codigo: "VB-001", titulo: "Blusa", precio: 450, categoria: "blusas", talla: "M", color: "Rojo", stock: 2, ...extra });
const parse = (...rows: Cell[][]) => parseImportTable([HEADER, ...rows]);
const errorsOf = (...rows: Cell[][]) => parse(...rows).groups.flatMap((g) => g.rows.flatMap((r) => r.errors));

describe("parseImportTable", () => {
  it("agrupa por código y hereda los datos del producto de la primera fila", () => {
    const p = parse(
      blusa({ codigo: "vb-001", descripcion: "Lino", temporada: "Primavera / Verano", navidad: "Sí" }),
      row({ codigo: "VB-001", talla: "G", color: "Rojo", stock: "3" }),
      row({ codigo: "VB-002", titulo: "Anillo", precio: "1,250.50", categoria: "Joyería Oro", joyeria: "si", talla: "U", color: "Oro", stock: 1 }),
    );
    expect(p.errorCount).toBe(0);
    expect(p.groups.map((g) => [g.sku, g.rows.length])).toEqual([["VB-001", 2], ["VB-002", 1]]);
    expect(p.payload).toEqual([
      { sku: "VB-001", title: "Blusa", description: "Lino", price: 450, category: "blusas", season: "primavera_verano", is_jewelry: false, is_christmas: true, size: "M", color: "Rojo", stock: 2 },
      { sku: "VB-001", title: "Blusa", description: "Lino", price: 450, category: "blusas", season: "primavera_verano", is_jewelry: false, is_christmas: true, size: "G", color: "Rojo", stock: 3 },
      { sku: "VB-002", title: "Anillo", description: null, price: 1250.5, category: "joyeria_oro", season: null, is_jewelry: true, is_christmas: false, size: "U", color: "Oro", stock: 1 },
    ]);
  });

  it("acepta encabezados con acentos, mayúsculas y en otro orden", () => {
    const header = ["Stock", "Color", "Talla", "Categoría", "Precio", "Título", "Código"];
    const p = parseImportTable([[], header, [5, "Negro", "CH", "vestidos", 900, "Vestido", "VB-9"]]);
    expect(p.errorCount).toBe(0);
    expect(p.groups[0].rows[0].line).toBe(3);
    expect(p.payload?.[0]).toMatchObject({ sku: "VB-9", category: "vestidos", season: null, is_jewelry: false, stock: 5 });
  });

  it.each([
    ["precio vacío", blusa({ precio: "" }), /Falta el precio/],
    ["precio negativo", blusa({ precio: -10 }), /negativo/],
    ["precio en texto", blusa({ precio: "barato" }), /no es un número/],
    ["precio 0 en ropa", blusa({ precio: 0 }), /mayor a 0/],
    ["categoría inválida", blusa({ categoria: "faldas" }), /Categoría «faldas» no válida/],
    ["temporada inválida", blusa({ temporada: "verano" }), /Temporada «verano»/],
    ["stock no entero", blusa({ stock: 1.5 }), /entero/],
    ["stock en texto", blusa({ stock: "dos" }), /entero/],
    ["stock negativo", blusa({ stock: -1 }), /negativo/],
    ["stock vacío", blusa({ stock: "" }), /Falta el stock/],
    ["sin talla", blusa({ talla: "" }), /Falta la talla/],
    ["sin código", blusa({ codigo: "" }), /Falta el código/],
    ["código con espacios", blusa({ codigo: "VB 001" }), /Código inválido/],
    ["joyería con sí/no inválido", blusa({ joyeria: "tal vez" }), /Joyería debe ser/],
    ["joyería con categoría de ropa", blusa({ joyeria: "sí" }), /joyeria_oro o joyeria_plata/],
    ["categoría de joyería sin marcar joyería", blusa({ categoria: "joyeria_plata" }), /marca joyería/],
    ["joyería con temporada", blusa({ joyeria: "sí", categoria: "joyeria_oro", temporada: "navidad" }), /no lleva temporada/],
  ])("marca %s", (_label, r, error) => {
    expect(errorsOf(r).join(" ")).toMatch(error);
  });

  it("acepta precio 0 en joyería", () => {
    expect(errorsOf(blusa({ precio: 0, joyeria: "sí", categoria: "joyeria_oro" }))).toEqual([]);
  });

  it("marca combinaciones repetidas sin importar mayúsculas ni acentos", () => {
    const p = parse(blusa({ talla: "Única", color: "Rojo" }), blusa({ talla: "unica", color: "ROJO" }));
    expect(p.groups[0].rows[0].errors).toEqual([]);
    expect(p.groups[0].rows[1].errors.join()).toMatch(/repetida/);
    expect(p.payload).toBeNull();
  });

  it("marca datos del producto distintos en otra fila del mismo código", () => {
    const p = parse(
      blusa(),
      blusa({ talla: "G", titulo: "Otra blusa", precio: 500, categoria: "vestidos", joyeria: "no", navidad: "sí" }),
    );
    expect(p.groups[0].rows[1].errors).toEqual([
      "Título distinto al de la primera fila del código.",
      "Precio distinto al de la primera fila del código.",
      "Categoría distinto al de la primera fila del código.",
      "Navidad distinto al de la primera fila del código.",
    ]);
  });

  it("repetir los mismos datos en cada fila es válido", () => {
    expect(errorsOf(blusa({ titulo: "Blusa" }), blusa({ titulo: " blusa ", talla: "G", precio: "450.00" }))).toEqual([]);
  });

  it("ignora filas vacías y cuenta líneas como en Excel", () => {
    const p = parse([], blusa({ stock: "x" }), [null, ""]);
    expect(p.rowCount).toBe(1);
    expect(p.groups[0].rows[0].line).toBe(3);
  });

  it("rechaza archivos sin columnas obligatorias o demasiado grandes", () => {
    expect(parseImportTable([["codigo", "titulo"], ["A", "B"]]).fileErrors[0]).toMatch(/Faltan columnas: precio, categoria, talla, color, stock/);
    expect(parseImportTable([]).fileErrors[0]).toMatch(/vacío/);
    expect(parseImportTable([HEADER]).fileErrors[0]).toMatch(/no tiene filas/);
    const many = Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, i) => blusa({ talla: `T${i}` }));
    const big = parse(...many);
    expect(big.fileErrors[0]).toMatch(/máximo por carga es 500/);
    expect(big.payload).toBeNull();
  });
});

describe("parsePrice", () => {
  it.each([
    [690.5, 690.5],
    ["690,50", 690.5],
    ["$1,200.00", 1200],
    [" 1200 ", 1200],
    ["12,34,5", Number.NaN],
    ["", Number.NaN],
  ])("%s → %s", (input, expected) => {
    expect(parsePrice(input)).toBe(expected);
  });
});

describe("CSV", () => {
  it("lee separador ; con comillas, saltos de línea y BOM", () => {
    const csv = '\uFEFFcodigo;titulo;descripcion\r\nVB-1;"Blusa ""Lino""";"Dos\nlíneas"\r\nVB-2;Falda;\r\n';
    expect(parseCsv(csv)).toEqual([
      ["codigo", "titulo", "descripcion"],
      ["VB-1", 'Blusa "Lino"', "Dos\nlíneas"],
      ["VB-2", "Falda", ""],
    ]);
  });

  it("lee separador , y la última fila sin salto final", () => {
    expect(parseCsv("a,b\n1,2")).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("decodifica UTF-8 y, si no es válido, Windows-1252", () => {
    expect(decodeCsv(new TextEncoder().encode("Suéter").buffer)).toBe("Suéter");
    expect(decodeCsv(new Uint8Array([0x53, 0x75, 0xe9, 0x74, 0x65, 0x72]).buffer)).toBe("Suéter");
  });

  it("un CSV completo pasa la validación", () => {
    const csv = [COLUMNS.join(";"), "VB-1;Suéter;;899,90;sueter;otono_invierno;no;;CH;Gris;4"].join("\n");
    const p = parseImportTable(parseCsv(csv));
    expect(p.errorCount).toBe(0);
    expect(p.payload?.[0]).toMatchObject({ price: 899.9, season: "otono_invierno", is_christmas: false, stock: 4 });
  });
});

describe("plantilla", () => {
  it("la plantilla generada se vuelve a leer sin errores", async () => {
    const buffer = await writeXlsxFile([
      { sheet: "Productos", data: [HEADER, ...TEMPLATE_EXAMPLE] },
      { sheet: "Valores válidos", data: validValuesTable() },
    ]).toArrayBuffer();
    const sheets = await readXlsxFile(buffer);
    expect(sheets.map((s) => s.sheet)).toEqual(["Productos", "Valores válidos"]);
    const p = parseImportTable(sheets[0].data);
    expect(p.errorCount).toBe(0);
    expect(p.payload).toHaveLength(2);
  });

  it("la hoja de valores válidos lista todas las categorías y temporadas", () => {
    const table = validValuesTable();
    expect(table.slice(1).map((r) => r[0]).filter(Boolean)).toHaveLength(11);
    expect(table.slice(1).map((r) => r[3])).toEqual(expect.arrayContaining(["primavera_verano", "otono_invierno", "navidad"]));
  });
});

describe("importSummary", () => {
  it.each([
    [{ products: 12, variants: 38, skipped: ["VB-001", "VB-007"] }, "12 productos y 38 variantes creados, 2 códigos ya existían: VB-001, VB-007"],
    [{ products: 1, variants: 1, skipped: [] }, "1 producto y 1 variante creados"],
    [{ products: 0, variants: 0, skipped: ["VB-001"] }, "No se creó ningún producto, 1 código ya existía: VB-001"],
  ])("%o", (result, text) => {
    expect(importSummary(result)).toBe(text);
  });
});
