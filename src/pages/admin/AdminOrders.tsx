import { useCallback, useEffect, useState } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { ConfirmationModal } from "@/components/ConfirmationModal";
import { ChevronDown } from "lucide-react";
import { toast } from "sonner";

type OrderStatus = "pending" | "confirmed" | "cancelled";

interface OrderRow {
  id: string;
  customer_name: string;
  customer_phone: string;
  shipping_address: string;
  notes: string | null;
  total: number;
  status: OrderStatus;
  created_at: string;
}
interface ItemRow {
  product_title: string; size: string; color: string; quantity: number; unit_price: number;
}

const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  cancelled: "Cancelado",
};

const STATUS_STYLES: Record<OrderStatus, string> = {
  pending: "bg-accent/20 text-foreground",
  confirmed: "bg-primary text-primary-foreground",
  cancelled: "bg-muted text-muted-foreground line-through",
};

const AdminOrders = () => {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [items, setItems] = useState<Record<string, ItemRow[]>>({});
  const [actingId, setActingId] = useState<string | null>(null);
  const [orderToCancel, setOrderToCancel] = useState<OrderRow | null>(null);

  const loadOrders = useCallback(async () => {
    const { data, error } = await supabase.from("orders").select("*").order("created_at", { ascending: false });
    if (error) {
      toast.error("No se pudieron cargar los pedidos");
      return;
    }
    if (data) setOrders(data as OrderRow[]);
  }, []);

  useEffect(() => {
    document.title = "Pedidos — Admin";
    loadOrders();
  }, [loadOrders]);

  const loadItems = async (orderId: string) => {
    if (items[orderId]) return;
    const { data } = await supabase.from("order_items").select("*").eq("order_id", orderId);
    if (data) setItems(prev => ({ ...prev, [orderId]: data as ItemRow[] }));
  };

  const setStatus = async (order: OrderRow, status: OrderStatus) => {
    setActingId(order.id);
    const { error } = await supabase.rpc("set_order_status", { _order_id: order.id, _status: status });
    setActingId(null);
    if (error) {
      toast.error(error.message || "No se pudo actualizar el pedido");
      return;
    }
    toast.success(
      status === "cancelled" ? "Pedido cancelado; stock devuelto" : `Pedido marcado como ${STATUS_LABELS[status].toLowerCase()}`
    );
    loadOrders();
  };

  const confirmCancel = async () => {
    if (!orderToCancel) return;
    await setStatus(orderToCancel, "cancelled");
    setOrderToCancel(null);
  };

  const activeOrders = orders.filter(o => o.status !== "cancelled");
  const totalSales = activeOrders.reduce((s, o) => s + Number(o.total), 0);
  const pendingCount = orders.filter(o => o.status === "pending").length;

  return (
    <AdminLayout>
      <h1 className="font-serif text-3xl text-primary mb-2">Pedidos</h1>
      <p className="text-sm text-muted-foreground mb-6">
        {activeOrders.length} pedidos activos ({pendingCount} pendientes) · Total acumulado: ${totalSales.toLocaleString("es-MX")} MXN
      </p>

      {orders.length === 0 ? (
        <p className="text-muted-foreground italic py-12 text-center">Aún no hay pedidos.</p>
      ) : (
        <div className="space-y-3">
          {orders.map(o => (
            <Collapsible key={o.id} className="bg-card border border-border">
              <CollapsibleTrigger
                onClick={() => loadItems(o.id)}
                className="w-full p-4 flex items-center justify-between text-left hover:bg-secondary/50"
              >
                <div>
                  <p className="font-medium">{o.customer_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(o.created_at).toLocaleString("es-MX")} · {o.customer_phone}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className={`text-[10px] uppercase tracking-widest px-2 py-1 ${STATUS_STYLES[o.status] ?? ""}`}>
                    {STATUS_LABELS[o.status] ?? o.status}
                  </span>
                  <span className="font-serif text-lg text-primary">
                    ${Number(o.total).toLocaleString("es-MX")}
                  </span>
                  <ChevronDown className="h-4 w-4" />
                </div>
              </CollapsibleTrigger>
              <CollapsibleContent className="p-4 border-t border-border bg-secondary/20 text-sm">
                <p className="text-xs text-muted-foreground mb-2">ID: {o.id}</p>
                <p><strong>Envío:</strong> {o.shipping_address}</p>
                {o.notes && <p><strong>Notas:</strong> {o.notes}</p>}
                <div className="mt-3">
                  <p className="font-medium mb-1">Productos:</p>
                  <ul className="space-y-1 text-xs">
                    {(items[o.id] || []).map((it, i) => (
                      <li key={i}>
                        • {it.product_title} (T:{it.size} / {it.color}) × {it.quantity} — ${(Number(it.unit_price) * it.quantity).toLocaleString("es-MX")}
                      </li>
                    ))}
                  </ul>
                </div>
                {o.status !== "cancelled" && (
                  <div className="mt-4 flex gap-2">
                    {o.status === "pending" && (
                      <Button size="sm" disabled={actingId === o.id} onClick={() => setStatus(o, "confirmed")}>
                        Confirmar
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={actingId === o.id}
                      onClick={() => setOrderToCancel(o)}
                    >
                      Cancelar y devolver stock
                    </Button>
                  </div>
                )}
              </CollapsibleContent>
            </Collapsible>
          ))}
        </div>
      )}

      <ConfirmationModal
        isOpen={orderToCancel !== null}
        onClose={() => { if (!actingId) setOrderToCancel(null); }}
        onConfirm={confirmCancel}
        title="Cancelar pedido"
        description={`¿Cancelar el pedido de ${orderToCancel?.customer_name ?? ""}? Las piezas regresarán al inventario y no se puede deshacer.`}
      />
    </AdminLayout>
  );
};

export default AdminOrders;
