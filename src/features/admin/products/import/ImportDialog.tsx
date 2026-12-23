import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CircleAlert, FileSpreadsheet, Upload, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { catalogKeys } from "@/features/catalog/api";
import { cx } from "@/lib/cx";
import { formatPrice } from "@/lib/format";
import { CATEGORY_LABELS, SEASON_LABELS } from "@/types/shop";
import { Button, buttonClasses } from "@/ui/Button";
import { adminKeys, importProducts, type ImportResult } from "../../api";
import { ACCEPTED_FILES, ImportFileError, downloadTemplate, readImportFile } from "./excelFiles";
import { MAX_IMPORT_ROWS, importSummary, parseImportTable, type ImportPreview, type PreviewGroup } from "./importSheet";

type Step =
  | { kind: "pick"; error?: string }
  | { kind: "reading" }
  | { kind: "preview"; fileName: string; preview: ImportPreview }
  | { kind: "done"; result: ImportResult };

/**
 * Carga de productos desde Excel: elegir archivo → vista previa → importar → resumen.
 * Se monta solo mientras está abierto, así cada apertura empieza de cero.
 */
export function ImportDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const inputId = useId();
  const queryClient = useQueryClient();
  const [step, setStep] = useState<Step>({ kind: "pick" });
  const [onlyErrors, setOnlyErrors] = useState(false);

  const save = useMutation({
    mutationFn: importProducts,
    onSuccess: (result) => {
      setStep({ kind: "done", result });
      toast.success(importSummary(result));
      queryClient.invalidateQueries({ queryKey: adminKeys.products });
      queryClient.invalidateQueries({ queryKey: catalogKeys.all });
    },
  });
  const busy = step.kind === "reading" || save.isPending;

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    // Adelanta la descarga del lector mientras la usuaria elige el archivo.
    void import("read-excel-file/universal-single-thread").catch(() => {});
    return () => dialog?.close();
  }, []);

  const close = () => {
    if (!busy) onClose();
  };

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    setStep({ kind: "reading" });
    save.reset();
    try {
      const table = await readImportFile(file);
      setStep({ kind: "preview", fileName: file.name, preview: parseImportTable(table) });
      setOnlyErrors(false);
    } catch (e) {
      setStep({ kind: "pick", error: e instanceof ImportFileError ? e.message : "No se pudo leer el archivo." });
    }
  };

  const template = () => downloadTemplate().catch(() => toast.error("No se pudo generar la plantilla"));

  const filePicker = (label: string, variant: "primary" | "ghost") => (
    <>
      <input
        id={inputId}
        type="file"
        accept={ACCEPTED_FILES}
        className="sr-only"
        disabled={busy}
        onChange={(e) => {
          void pickFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <label htmlFor={inputId} className={buttonClasses({ variant }, "cursor-pointer has-[:disabled]:opacity-45")}>
        <Upload className="size-4" /> {label}
      </label>
    </>
  );

  return (
    <dialog
      ref={ref}
      aria-labelledby={`${inputId}-title`}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
      className={cx(
        "m-auto flex-col rounded-xl bg-bone-50 p-0 text-ink-900 backdrop:bg-ink-900/40 open:flex",
        "max-h-[calc(100dvh-1rem)] w-[min(52rem,calc(100%-1rem))] sm:max-h-[calc(100dvh-4rem)]",
      )}
    >
      <header className="flex items-start justify-between gap-3 border-b border-line px-4 py-4 sm:px-6">
        <div className="min-w-0">
          <h2 id={`${inputId}-title`} className="text-2xl text-wine-700">
            Cargar desde Excel
          </h2>
          {step.kind === "preview" && <p className="mt-0.5 truncate text-sm text-ink-500">{step.fileName}</p>}
        </div>
        <button type="button" onClick={close} disabled={busy} aria-label="Cerrar" className="-mr-2 grid size-10 shrink-0 place-items-center text-ink-500 hover:text-wine-700">
          <X className="size-5" />
        </button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
        {step.kind === "pick" && (
          <div className="space-y-5">
            <ul className="list-disc space-y-1.5 pl-5 text-ink-700">
              <li>Una fila por talla y color. Las filas con el mismo código forman un producto.</li>
              <li>Título, precio y categoría se toman de la primera fila del código; en las siguientes puedes dejarlos vacíos.</li>
              <li>Hasta {MAX_IMPORT_ROWS} filas por archivo, en .xlsx o .csv.</li>
              <li>Los productos se crean <strong>ocultos</strong>: se muestran en la tienda cuando les subas foto.</li>
            </ul>
            {step.error && <ErrorBox>{step.error}</ErrorBox>}
            <div className="flex flex-col gap-2 sm:flex-row">
              {filePicker("Elegir archivo", "primary")}
              <Button variant="secondary" onClick={template}>
                <FileSpreadsheet className="size-4" /> Descargar plantilla
              </Button>
            </div>
          </div>
        )}

        {step.kind === "reading" && <p className="py-12 text-center text-ink-500" aria-live="polite">Leyendo archivo…</p>}

        {step.kind === "preview" && (
          <Preview preview={step.preview} onlyErrors={onlyErrors} setOnlyErrors={setOnlyErrors} serverError={save.error} />
        )}

        {step.kind === "done" && (
          <div className="space-y-4" aria-live="polite">
            <p className="font-serif text-2xl text-ink-900">{importSummary(step.result)}.</p>
            {step.result.products > 0 && (
              <p className="rounded-lg border border-gold-300 bg-gold-200/40 px-4 py-3 text-ink-700">
                Los productos nuevos quedaron <strong>ocultos</strong> porque aún no tienen foto. Ábrelos desde el filtro
                «Ocultos», súbeles foto y márcalos como visibles.
              </p>
            )}
          </div>
        )}
      </div>

      {(step.kind === "preview" || step.kind === "done") && (
        <footer className="flex flex-col-reverse gap-2 border-t border-line px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
          {step.kind === "preview" ? (
            <>
              {filePicker("Elegir otro archivo", "ghost")}
              <Button
                disabled={!step.preview.payload || save.isPending}
                onClick={() => step.preview.payload && save.mutate(step.preview.payload)}
              >
                {save.isPending
                  ? "Importando…"
                  : step.preview.payload
                    ? `Importar ${step.preview.groups.length} ${step.preview.groups.length === 1 ? "producto" : "productos"}`
                    : "Corrige los errores para importar"}
              </Button>
            </>
          ) : (
            <Button onClick={onClose}>Listo</Button>
          )}
        </footer>
      )}
    </dialog>
  );
}

function ErrorBox({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="flex gap-2 rounded-lg border border-danger/30 bg-danger/5 px-4 py-3 text-danger">
      <CircleAlert className="mt-0.5 size-4 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

function Preview({
  preview,
  onlyErrors,
  setOnlyErrors,
  serverError,
}: {
  preview: ImportPreview;
  onlyErrors: boolean;
  setOnlyErrors: (v: boolean) => void;
  serverError: Error | null;
}) {
  if (preview.fileErrors.length > 0) {
    return (
      <div className="space-y-2">
        {preview.fileErrors.map((e) => (
          <ErrorBox key={e}>{e}</ErrorBox>
        ))}
      </div>
    );
  }

  const variants = preview.rowCount;
  const withErrors = preview.groups.filter((g) => g.errorCount > 0);
  const shown = onlyErrors ? withErrors : preview.groups;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="tabular text-ink-700" aria-live="polite">
          {preview.groups.length} {preview.groups.length === 1 ? "producto" : "productos"} · {variants}{" "}
          {variants === 1 ? "variante" : "variantes"}
          {preview.errorCount > 0 && (
            <span className="text-danger">
              {" "}
              · {preview.errorCount} {preview.errorCount === 1 ? "error" : "errores"} en {withErrors.length}{" "}
              {withErrors.length === 1 ? "producto" : "productos"}
            </span>
          )}
        </p>
        {withErrors.length > 0 && (
          <label className="inline-flex items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" checked={onlyErrors} onChange={(e) => setOnlyErrors(e.target.checked)} className="size-4 accent-wine-700" />
            Ver solo con errores
          </label>
        )}
      </div>

      {serverError && <ErrorBox>No se importó nada: {serverError.message}</ErrorBox>}

      <ul className="space-y-3">
        {shown.map((g, i) => (
          <GroupCard key={`${g.sku}-${i}`} group={g} />
        ))}
      </ul>
    </div>
  );
}

function GroupCard({ group: g }: { group: PreviewGroup }) {
  const meta = [
    g.category ? CATEGORY_LABELS[g.category] : null,
    g.season ? SEASON_LABELS[g.season] : null,
    g.isChristmas ? "Navidad" : null,
  ].filter(Boolean);

  return (
    <li className={cx("overflow-hidden rounded-lg border bg-bone-50", g.errorCount > 0 ? "border-danger/40" : "border-line")}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 bg-bone-100 px-3 py-2.5 sm:px-4">
        <div className="min-w-0">
          <p className="font-medium text-ink-900">
            <span className="tabular mr-2 text-sm text-ink-500">{g.sku || "Sin código"}</span>
            {g.title || <span className="text-ink-300">Sin título</span>}
          </p>
          {meta.length > 0 && <p className="text-sm text-ink-500">{meta.join(" · ")}</p>}
        </div>
        {g.price !== null && <p className="tabular text-sm text-ink-900">{formatPrice(g.price)}</p>}
      </div>
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-ink-500">
          <tr>
            <th scope="col" className="w-14 px-3 py-1.5 font-normal sm:px-4">Fila</th>
            <th scope="col" className="px-2 py-1.5 font-normal">Talla</th>
            <th scope="col" className="px-2 py-1.5 font-normal">Color</th>
            <th scope="col" className="px-3 py-1.5 text-right font-normal sm:px-4">Stock</th>
          </tr>
        </thead>
        <tbody>
          {g.rows.map((r) => {
            const bad = r.errors.length > 0;
            return (
              <tr key={r.line} className={cx("border-t border-line align-top", bad && "bg-danger/5 text-danger")}>
                <td className="tabular px-3 py-2 sm:px-4">{r.line}</td>
                <td className="px-2 py-2 break-words" colSpan={bad ? 3 : 1}>
                  {bad ? (
                    <>
                      <span className="text-ink-700">
                        {[r.size || "—", r.color || "—", r.stock ? `stock ${r.stock}` : null].filter(Boolean).join(" · ")}
                      </span>
                      <ul className="mt-1 space-y-0.5">
                        {r.errors.map((e) => (
                          <li key={e} className="flex gap-1.5">
                            <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                            {e}
                          </li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    r.size
                  )}
                </td>
                {!bad && (
                  <>
                    <td className="px-2 py-2 break-words">{r.color}</td>
                    <td className="tabular px-3 py-2 text-right sm:px-4">{r.stock}</td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </li>
  );
}
