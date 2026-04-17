import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import {
  Collapsible, CollapsibleContent, CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown } from "lucide-react";

interface OrderRow {
  id: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  shipping_address: string;
  notes: string | null;
  total: number;
  status: string;
  created_at: string;
}
interface ItemRow {
  product_title: string; size: string; color: string; quantity: number; unit_price: number;
}

const AdminOrders = () => {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [items, setItems] = useState<Record<string, ItemRow[]>>({});

  useEffect(() => {
    document.title = "Pedidos — Admin";
    (async () => {
      const { data } = await supabase.from("orders").select("*").order("created_at", { ascending: false });
      if (data) setOrders(data as OrderRow[]);
    })();
  }, []);

  const loadItems = async (orderId: string) => {
    if (items[orderId]) return;
    const { data } = await supabase.from("order_items").select("*").eq("order_id", orderId);
    if (data) setItems(prev => ({ ...prev, [orderId]: data as ItemRow[] }));
  };

  const totalSales = orders.reduce((s, o) => s + Number(o.total), 0);

  return (
    <AdminLayout>
      <h1 className="font-serif text-3xl text-primary mb-2">Pedidos</h1>
      <p className="text-sm text-muted-foreground mb-6">
        {orders.length} pedidos · Total acumulado: ${totalSales.toLocaleString("es-MX")} MXN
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
                  <span className="font-serif text-lg text-primary">
                    ${Number(o.total).toLocaleString("es-MX")}
                  </span>
                  <ChevronDown className="h-4 w-4" />
                </div>
              </CollapsibleTrigger>
              <CollapsibleContent className="p-4 border-t border-border bg-secondary/20 text-sm">
                <p><strong>Envío:</strong> {o.shipping_address}</p>
                {o.customer_email && <p><strong>Email:</strong> {o.customer_email}</p>}
                {o.notes && <p><strong>Notas:</strong> {o.notes}</p>}
                <div className="mt-3">
                  <p className="font-medium mb-1">Productos:</p>
                  <ul className="space-y-1 text-xs">
                    {(items[o.id] || []).map((it, i) => (
                      <li key={i}>
                        • {it.product_title} (T:{it.size} / {it.color}) × {it.quantity} — ${(it.unit_price * it.quantity).toLocaleString("es-MX")}
                      </li>
                    ))}
                  </ul>
                </div>
              </CollapsibleContent>
            </Collapsible>
          ))}
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminOrders;
