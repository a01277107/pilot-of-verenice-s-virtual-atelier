import { SITE } from "@/config/site";
import type { SalesSummary } from "./summarize";

const WINE: [number, number, number] = [101, 29, 45];
const money = (n: number) =>
  `$${n.toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pct = (share: number) => `${(share * 100).toFixed(1)}%`;

/** Genera y descarga el PDF. jsPDF se descarga solo en este momento (≈140 KB). */
export async function downloadReportPdf(summary: SalesSummary, periodLabel: string, fileName: string) {
  const [{ default: JsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new JsPDF({ unit: "pt", format: "letter" });
  const lastY = () => (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 0;
  const tableBase = {
    theme: "striped" as const,
    headStyles: { fillColor: WINE, textColor: 255 },
    styles: { fontSize: 10, cellPadding: 6 },
    margin: { left: 40, right: 40 },
  };

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...WINE);
  doc.text(`${SITE.name} ${SITE.tagline}`, 40, 50);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(80);
  doc.text(`Reporte mensual de ventas — ${periodLabel}`, 40, 70);
  doc.text(`Generado: ${new Date().toLocaleString("es-MX")} · No incluye pedidos cancelados`, 40, 86);
  doc.setDrawColor(176, 141, 87);
  doc.line(40, 96, 572, 96);

  autoTable(doc, {
    ...tableBase,
    theme: "grid",
    startY: 112,
    head: [["Indicador", "Valor"]],
    body: [
      ["Total vendido", money(summary.totalSales)],
      ["Pedidos", String(summary.orders)],
      ["Ticket promedio", money(summary.avgTicket)],
      ["Unidades vendidas", String(summary.units)],
    ],
  });

  const section = (title: string) => {
    const y = lastY() + 24;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(0);
    doc.text(title, 40, y);
    return y + 10;
  };

  autoTable(doc, {
    ...tableBase,
    startY: section("Productos más vendidos"),
    head: [["#", "Producto", "Unidades", "Ingresos"]],
    body: summary.topProducts.length
      ? summary.topProducts.map((p, i) => [String(i + 1), p.title, String(p.units), money(p.revenue)])
      : [["—", "Sin ventas en el período", "0", money(0)]],
    columnStyles: { 0: { cellWidth: 30 }, 2: { halign: "right" }, 3: { halign: "right" } },
  });

  for (const [title, rows] of [
    ["Ventas por categoría", summary.byCategory],
    ["Ventas por temporada", summary.bySeason],
  ] as const) {
    autoTable(doc, {
      ...tableBase,
      startY: section(title),
      head: [["", "Unidades", "Ingresos", "% del total"]],
      body: rows.length ? rows.map((r) => [r.label, String(r.units), money(r.revenue), pct(r.share)]) : [["Sin datos", "0", money(0), "0%"]],
      columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } },
    });
  }

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(120);
    doc.text(`${SITE.name} · Reporte ${periodLabel} · Página ${i} de ${pages}`, 40, 770);
  }
  doc.save(fileName);
}
