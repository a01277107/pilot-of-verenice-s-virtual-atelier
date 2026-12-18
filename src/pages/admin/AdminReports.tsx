import { useEffect, useMemo, useState } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Download, FileText } from "lucide-react";
import { toast } from "sonner";
import { CATEGORY_LABELS, SEASON_LABELS, ProductCategory, Season } from "@/types/shop";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { SITE } from "@/config/site";

interface OrderRow {
  id: string;
  total: number;
  created_at: string;
  customer_name: string;
}
interface ItemRow {
  order_id: string;
  product_title: string;
  quantity: number;
  unit_price: number;
  variant_id: string;
}
interface VariantRow {
  id: string;
  product_id: string;
}
interface ProductRow {
  id: string;
  category: ProductCategory;
  season: Season | null;
}

const MONTHS = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

const fmt = (n: number) =>
  `$${Number(n).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const AdminReports = () => {
  const initialDate = useMemo(() => new Date(), []);
  const [year, setYear] = useState<number>(initialDate.getFullYear());
  const [month, setMonth] = useState<number>(initialDate.getMonth());
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [items, setItems] = useState<ItemRow[]>([]);
  const [variants, setVariants] = useState<VariantRow[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);

  const yearOptions = useMemo(() => {
    const ys: number[] = [];
    for (let y = initialDate.getFullYear(); y >= initialDate.getFullYear() - 4; y--) ys.push(y);
    return ys;
  }, [initialDate]);

  useEffect(() => {
    document.title = `Reportes — ${SITE.name}`;
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const start = new Date(year, month, 1).toISOString();
      const end = new Date(year, month + 1, 1).toISOString();

      const { data: ords, error: oErr } = await supabase
        .from("orders")
        .select("id, total, created_at, customer_name")
        .neq("status", "cancelled")
        .gte("created_at", start)
        .lt("created_at", end)
        .order("created_at", { ascending: false });

      if (oErr) {
        toast.error("No se pudieron cargar los pedidos");
        setLoading(false);
        return;
      }
      const ordersData = (ords || []) as OrderRow[];
      setOrders(ordersData);

      if (ordersData.length === 0) {
        setItems([]);
        setVariants([]);
        setProducts([]);
        setLoading(false);
        return;
      }

      const orderIds = ordersData.map((o) => o.id);
      const { data: its } = await supabase
        .from("order_items")
        .select("order_id, product_title, quantity, unit_price, variant_id")
        .in("order_id", orderIds);
      const itemsData = (its || []) as ItemRow[];
      setItems(itemsData);

      const variantIds = Array.from(new Set(itemsData.map((i) => i.variant_id)));
      let variantsData: VariantRow[] = [];
      let productsData: ProductRow[] = [];
      if (variantIds.length) {
        const { data: vrs } = await supabase
          .from("product_variants")
          .select("id, product_id")
          .in("id", variantIds);
        variantsData = (vrs || []) as VariantRow[];
        const productIds = Array.from(new Set(variantsData.map((v) => v.product_id)));
        if (productIds.length) {
          const { data: prs } = await supabase
            .from("products")
            .select("id, category, season")
            .in("id", productIds);
          productsData = (prs || []) as ProductRow[];
        }
      }
      setVariants(variantsData);
      setProducts(productsData);
      setLoading(false);
    };
    load();
  }, [year, month]);

  const variantToProduct = useMemo(() => {
    const productById = new Map(products.map((p) => [p.id, p]));
    const map = new Map<string, ProductRow | undefined>();
    variants.forEach((v) => map.set(v.id, productById.get(v.product_id)));
    return map;
  }, [variants, products]);

  const totalSales = orders.reduce((s, o) => s + Number(o.total), 0);
  const totalOrders = orders.length;
  const avgTicket = totalOrders > 0 ? totalSales / totalOrders : 0;
  const totalUnits = items.reduce((s, i) => s + i.quantity, 0);

  const topProducts = useMemo(() => {
    const map = new Map<string, { title: string; units: number; revenue: number }>();
    items.forEach((i) => {
      const cur = map.get(i.product_title) || { title: i.product_title, units: 0, revenue: 0 };
      cur.units += i.quantity;
      cur.revenue += i.quantity * Number(i.unit_price);
      map.set(i.product_title, cur);
    });
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 10);
  }, [items]);

  const byCategory = useMemo(() => {
    const map = new Map<ProductCategory | "desconocida", { units: number; revenue: number }>();
    items.forEach((i) => {
      const prod = variantToProduct.get(i.variant_id);
      const key = (prod?.category ?? "desconocida") as ProductCategory | "desconocida";
      const cur = map.get(key) || { units: 0, revenue: 0 };
      cur.units += i.quantity;
      cur.revenue += i.quantity * Number(i.unit_price);
      map.set(key, cur);
    });
    return Array.from(map.entries())
      .map(([cat, v]) => ({
        label: cat === "desconocida" ? "Sin categoría" : CATEGORY_LABELS[cat as ProductCategory],
        ...v,
      }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [items, variantToProduct]);

  const bySeason = useMemo(() => {
    const map = new Map<string, { units: number; revenue: number }>();
    items.forEach((i) => {
      const prod = variantToProduct.get(i.variant_id);
      const label = prod?.season
        ? SEASON_LABELS[prod.season]
        : prod
        ? "Sin temporada"
        : "Sin temporada";
      const cur = map.get(label) || { units: 0, revenue: 0 };
      cur.units += i.quantity;
      cur.revenue += i.quantity * Number(i.unit_price);
      map.set(label, cur);
    });
    return Array.from(map.entries())
      .map(([label, v]) => ({ label, ...v }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [items, variantToProduct]);

  const downloadPDF = () => {
    const doc = new jsPDF({ unit: "pt", format: "letter" });
    const periodLabel = `${MONTHS[month]} ${year}`;

    // Header
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.setTextColor(99, 13, 22); // burgundy
    doc.text(SITE.name, 40, 50);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(80);
    doc.text(`Reporte mensual de ventas — ${periodLabel}`, 40, 70);
    doc.text(`Generado: ${new Date().toLocaleString("es-MX")}`, 40, 86);

    doc.setDrawColor(99, 13, 22);
    doc.setLineWidth(1);
    doc.line(40, 96, 572, 96);

    // KPIs
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(0);
    doc.text("Resumen", 40, 120);

    autoTable(doc, {
      startY: 130,
      head: [["Indicador", "Valor"]],
      body: [
        ["Total vendido", fmt(totalSales)],
        ["Pedidos", String(totalOrders)],
        ["Ticket promedio", fmt(avgTicket)],
        ["Unidades vendidas", String(totalUnits)],
      ],
      theme: "grid",
      headStyles: { fillColor: [99, 13, 22], textColor: 255, fontStyle: "bold" },
      styles: { fontSize: 10, cellPadding: 6 },
      margin: { left: 40, right: 40 },
    });

    // Top products
    let y = ((doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 0) + 20;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("Productos más vendidos", 40, y);
    autoTable(doc, {
      startY: y + 10,
      head: [["#", "Producto", "Unidades", "Ingresos"]],
      body:
        topProducts.length === 0
          ? [["—", "Sin ventas en el período", "0", fmt(0)]]
          : topProducts.map((p, idx) => [
              String(idx + 1),
              p.title,
              String(p.units),
              fmt(p.revenue),
            ]),
      theme: "striped",
      headStyles: { fillColor: [99, 13, 22], textColor: 255 },
      styles: { fontSize: 10, cellPadding: 6 },
      columnStyles: {
        0: { cellWidth: 30 },
        2: { halign: "right", cellWidth: 70 },
        3: { halign: "right", cellWidth: 90 },
      },
      margin: { left: 40, right: 40 },
    });

    // By category
    y = ((doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 0) + 20;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("Ventas por categoría", 40, y);
    autoTable(doc, {
      startY: y + 10,
      head: [["Categoría", "Unidades", "Ingresos", "% del total"]],
      body:
        byCategory.length === 0
          ? [["Sin datos", "0", fmt(0), "0%"]]
          : byCategory.map((c) => [
              c.label,
              String(c.units),
              fmt(c.revenue),
              totalSales > 0 ? `${((c.revenue / totalSales) * 100).toFixed(1)}%` : "0%",
            ]),
      theme: "striped",
      headStyles: { fillColor: [99, 13, 22], textColor: 255 },
      styles: { fontSize: 10, cellPadding: 6 },
      columnStyles: {
        1: { halign: "right" },
        2: { halign: "right" },
        3: { halign: "right" },
      },
      margin: { left: 40, right: 40 },
    });

    // By season
    y = ((doc as jsPDF & { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 0) + 20;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("Ventas por temporada", 40, y);
    autoTable(doc, {
      startY: y + 10,
      head: [["Temporada", "Unidades", "Ingresos", "% del total"]],
      body:
        bySeason.length === 0
          ? [["Sin datos", "0", fmt(0), "0%"]]
          : bySeason.map((s) => [
              s.label,
              String(s.units),
              fmt(s.revenue),
              totalSales > 0 ? `${((s.revenue / totalSales) * 100).toFixed(1)}%` : "0%",
            ]),
      theme: "striped",
      headStyles: { fillColor: [99, 13, 22], textColor: 255 },
      styles: { fontSize: 10, cellPadding: 6 },
      columnStyles: {
        1: { halign: "right" },
        2: { halign: "right" },
        3: { halign: "right" },
      },
      margin: { left: 40, right: 40 },
    });

    // Footer
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(120);
      doc.text(`${SITE.name} · Reporte ${periodLabel} · Página ${i} de ${pageCount}`, 40, 770);
    }

    doc.save(`reporte-${year}-${String(month + 1).padStart(2, "0")}.pdf`);
  };

  return (
    <AdminLayout>
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
        <div>
          <h1 className="font-serif text-3xl text-primary">Reportes mensuales</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Resumen de ventas y desempeño por mes.
          </p>
        </div>
        <div className="flex gap-3 items-end flex-wrap">
          <div>
            <Label className="text-xs uppercase tracking-widest">Mes</Label>
            <Select value={String(month)} onValueChange={(v) => setMonth(Number(v))}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                {MONTHS.map((m, i) => (
                  <SelectItem key={i} value={String(i)}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs uppercase tracking-widest">Año</Label>
            <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
              <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
              <SelectContent>
                {yearOptions.map((y) => (
                  <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            onClick={downloadPDF}
            disabled={loading}
            className="bg-primary text-primary-foreground"
          >
            <Download className="h-4 w-4 mr-2" /> Descargar PDF
          </Button>
        </div>
      </div>

      {loading ? (
        <p className="py-12 text-center text-muted-foreground">Cargando…</p>
      ) : (
        <div className="space-y-8">
          {/* KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Total vendido", value: fmt(totalSales) },
              { label: "Pedidos", value: String(totalOrders) },
              { label: "Ticket promedio", value: fmt(avgTicket) },
              { label: "Unidades", value: String(totalUnits) },
            ].map((k) => (
              <div key={k.label} className="bg-card border border-border p-5">
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
                  {k.label}
                </p>
                <p className="font-serif text-2xl text-primary mt-2">{k.value}</p>
              </div>
            ))}
          </div>

          {/* Top productos */}
          <section className="bg-card border border-border">
            <header className="px-5 py-3 border-b border-border flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              <h2 className="font-serif text-lg text-primary">Productos más vendidos</h2>
            </header>
            {topProducts.length === 0 ? (
              <p className="p-6 text-center text-muted-foreground italic">
                Sin ventas en este período.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>#</TableHead>
                    <TableHead>Producto</TableHead>
                    <TableHead className="text-right">Unidades</TableHead>
                    <TableHead className="text-right">Ingresos</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {topProducts.map((p, idx) => (
                    <TableRow key={p.title}>
                      <TableCell>{idx + 1}</TableCell>
                      <TableCell className="font-medium">{p.title}</TableCell>
                      <TableCell className="text-right">{p.units}</TableCell>
                      <TableCell className="text-right">{fmt(p.revenue)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>

          {/* Por categoría */}
          <section className="bg-card border border-border">
            <header className="px-5 py-3 border-b border-border">
              <h2 className="font-serif text-lg text-primary">Ventas por categoría</h2>
            </header>
            {byCategory.length === 0 ? (
              <p className="p-6 text-center text-muted-foreground italic">Sin datos.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Categoría</TableHead>
                    <TableHead className="text-right">Unidades</TableHead>
                    <TableHead className="text-right">Ingresos</TableHead>
                    <TableHead className="text-right">%</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {byCategory.map((c) => (
                    <TableRow key={c.label}>
                      <TableCell>{c.label}</TableCell>
                      <TableCell className="text-right">{c.units}</TableCell>
                      <TableCell className="text-right">{fmt(c.revenue)}</TableCell>
                      <TableCell className="text-right">
                        {totalSales > 0 ? `${((c.revenue / totalSales) * 100).toFixed(1)}%` : "0%"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>

          {/* Por temporada */}
          <section className="bg-card border border-border">
            <header className="px-5 py-3 border-b border-border">
              <h2 className="font-serif text-lg text-primary">Ventas por temporada</h2>
            </header>
            {bySeason.length === 0 ? (
              <p className="p-6 text-center text-muted-foreground italic">Sin datos.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Temporada</TableHead>
                    <TableHead className="text-right">Unidades</TableHead>
                    <TableHead className="text-right">Ingresos</TableHead>
                    <TableHead className="text-right">%</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bySeason.map((s) => (
                    <TableRow key={s.label}>
                      <TableCell>{s.label}</TableCell>
                      <TableCell className="text-right">{s.units}</TableCell>
                      <TableCell className="text-right">{fmt(s.revenue)}</TableCell>
                      <TableCell className="text-right">
                        {totalSales > 0 ? `${((s.revenue / totalSales) * 100).toFixed(1)}%` : "0%"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </section>
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminReports;
