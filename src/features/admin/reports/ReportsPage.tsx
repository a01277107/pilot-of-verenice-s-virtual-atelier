import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/format";
import { usePageMeta } from "@/lib/usePageMeta";
import { Button } from "@/ui/Button";
import { Select } from "@/ui/Field";
import { AdminPageHeader } from "../AdminLayout";
import { adminKeys, fetchMonthReport } from "../api";
import { summarizeSales, type Breakdown } from "./summarize";

const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-line bg-bone-50 p-4 md:p-5">
      <p className="text-sm text-ink-500">{label}</p>
      <p className="tabular mt-1 font-serif text-2xl text-ink-900 md:text-3xl">{value}</p>
    </div>
  );
}

function BreakdownTable({ title, rows }: { title: string; rows: Breakdown[] }) {
  return (
    <section className="border border-line bg-bone-50">
      <h2 className="border-b border-line px-5 py-3 text-xl text-ink-900">{title}</h2>
      {rows.length === 0 ? (
        <p className="p-5 text-sm text-ink-500">Sin datos.</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.label} className="px-5 py-3">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-ink-900">{r.label}</span>
                <span className="tabular text-ink-900">{formatPrice(r.revenue)}</span>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <div className="h-1 flex-1 bg-bone-200">
                  <div className="h-full bg-wine-600" style={{ width: `${Math.max(2, r.share * 100)}%` }} />
                </div>
                <span className="tabular w-24 text-right text-xs text-ink-500">
                  {r.units} u · {(r.share * 100).toFixed(0)}%
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function ReportsPage() {
  usePageMeta("Reportes · Panel");
  const today = useMemo(() => new Date(), []);
  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth());
  const [exporting, setExporting] = useState(false);

  const report = useQuery({ queryKey: adminKeys.report(year, month), queryFn: () => fetchMonthReport(year, month) });
  const summary = useMemo(() => summarizeSales(report.data ?? []), [report.data]);
  const years = Array.from({ length: 5 }, (_, i) => today.getFullYear() - i);
  const period = `${MONTHS[month]} ${year}`;

  const exportPdf = async () => {
    setExporting(true);
    try {
      const { downloadReportPdf } = await import("./reportPdf");
      await downloadReportPdf(summary, period, `reporte-${year}-${String(month + 1).padStart(2, "0")}.pdf`);
    } catch {
      toast.error("No se pudo generar el PDF");
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <AdminPageHeader title="Reportes">
        <Select aria-label="Mes" value={month} onChange={(e) => setMonth(Number(e.target.value))} className="w-40">
          {MONTHS.map((m, i) => (
            <option key={m} value={i}>
              {m}
            </option>
          ))}
        </Select>
        <Select aria-label="Año" value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-28">
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </Select>
        <Button variant="secondary" onClick={exportPdf} disabled={exporting || report.isLoading || report.isError}>
          <Download className="size-4" /> {exporting ? "Generando…" : "PDF"}
        </Button>
      </AdminPageHeader>

      {report.isLoading ? (
        <p className="py-12 text-center text-ink-500">Cargando…</p>
      ) : report.isError ? (
        <p className="py-12 text-center text-danger">No se pudo cargar el reporte.</p>
      ) : (
        <div className="space-y-6">
          <p className="text-sm text-ink-500">{period} · no incluye pedidos cancelados.</p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Total vendido" value={formatPrice(summary.totalSales)} />
            <Stat label="Pedidos" value={String(summary.orders)} />
            <Stat label="Ticket promedio" value={formatPrice(Math.round(summary.avgTicket))} />
            <Stat label="Piezas" value={String(summary.units)} />
          </div>

          <section className="border border-line bg-bone-50">
            <h2 className="border-b border-line px-5 py-3 text-xl text-ink-900">Lo más vendido</h2>
            {summary.topProducts.length === 0 ? (
              <p className="p-5 text-sm text-ink-500">Sin ventas en este período.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-ink-500">
                  <tr className="border-b border-line">
                    <th className="w-10 px-5 py-2 font-normal">#</th>
                    <th className="py-2 font-normal">Producto</th>
                    <th className="py-2 text-right font-normal">Piezas</th>
                    <th className="px-5 py-2 text-right font-normal">Ingresos</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {summary.topProducts.map((p, i) => (
                    <tr key={p.title}>
                      <td className="tabular px-5 py-2.5 text-ink-500">{i + 1}</td>
                      <td className="py-2.5 text-ink-900">{p.title}</td>
                      <td className="tabular py-2.5 text-right">{p.units}</td>
                      <td className="tabular px-5 py-2.5 text-right">{formatPrice(p.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <div className="grid gap-6 md:grid-cols-2">
            <BreakdownTable title="Por categoría" rows={summary.byCategory} />
            <BreakdownTable title="Por temporada" rows={summary.bySeason} />
          </div>
        </div>
      )}
    </>
  );
}
