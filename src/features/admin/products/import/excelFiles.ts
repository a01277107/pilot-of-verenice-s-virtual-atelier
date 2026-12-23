import { COLUMNS, TEMPLATE_EXAMPLE, decodeCsv, parseCsv, validValuesTable, type Cell } from "./importSheet";

/*
 * Las librerías de Excel se descargan solo al usarlas (import dinámico), así no
 * pesan en la tienda ni en el resto del panel. Se usa la variante
 * «universal-single-thread»: no crea Web Workers desde blob:, que la CSP
 * (script-src 'self') bloquearía.
 */

export const ACCEPTED_FILES = ".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv";
const MAX_FILE_BYTES = 5 * 1024 * 1024;

export class ImportFileError extends Error {}

/** Lee un .xlsx (hoja «Productos» o la primera) o un .csv y devuelve sus celdas. */
export async function readImportFile(file: File): Promise<Cell[][]> {
  if (file.size > MAX_FILE_BYTES) throw new ImportFileError("El archivo pesa más de 5 MB.");
  const name = file.name.toLowerCase();

  if (name.endsWith(".csv")) return parseCsv(decodeCsv(await file.arrayBuffer()));

  if (name.endsWith(".xlsx")) {
    const { default: readXlsxFile } = await import("read-excel-file/universal-single-thread");
    let sheets;
    try {
      sheets = await readXlsxFile(file);
    } catch {
      throw new ImportFileError("No se pudo leer el archivo. ¿Es un .xlsx válido?");
    }
    const sheet = sheets.find((s) => s.sheet.trim().toLowerCase() === "productos") ?? sheets[0];
    return sheet?.data ?? [];
  }

  throw new ImportFileError(
    name.endsWith(".xls") ? "Los .xls antiguos no se pueden leer: guárdalo como .xlsx." : "Elige un archivo .xlsx o .csv.",
  );
}

/** Genera y descarga la plantilla con ejemplos y la hoja de valores válidos. */
export async function downloadTemplate() {
  const { default: writeXlsxFile } = await import("write-excel-file/universal-single-thread");
  const bold = (value: string) => ({ value, fontWeight: "bold" as const });
  const header = COLUMNS.map(bold);
  const valid = validValuesTable();

  const blob = await writeXlsxFile([
    {
      sheet: "Productos",
      data: [header, ...TEMPLATE_EXAMPLE],
      columns: [12, 26, 30, 10, 14, 18, 9, 9, 8, 12, 8].map((width) => ({ width })),
      stickyRowsCount: 1,
    },
    {
      sheet: "Valores válidos",
      data: [valid[0].map((v) => bold(String(v ?? ""))), ...valid.slice(1)],
      columns: [16, 18, 3, 18, 22, 3, 18].map((width) => ({ width })),
    },
  ]).toBlob();

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "plantilla-productos.xlsx";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
