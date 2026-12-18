import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCart } from "@/contexts/CartContext";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { buildWhatsAppUrl } from "@/config/site";

interface ServerOrder {
  order_id: string;
  total: number;
  items: {
    product_title: string;
    size: string;
    color: string;
    quantity: number;
    unit_price: number;
  }[];
}

const Checkout = () => {
  const { items, total, clear } = useCart();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: "", phone: "", address: "", notes: "",
  });

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm({ ...form, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      toast.error("Tu carrito está vacío");
      return;
    }
    if (!form.name || !form.phone || !form.address) {
      toast.error("Completa nombre, teléfono y dirección");
      return;
    }
    setLoading(true);

    // Abrir la pestaña dentro del gesto del usuario (antes del await); si se abre
    // después, Safari/iOS la bloquea como popup.
    const waWindow = window.open("about:blank", "_blank");
    if (waWindow) waWindow.opener = null;

    const { data, error } = await supabase.rpc("create_order_with_items", {
      _customer_name: form.name.trim(),
      _customer_phone: form.phone.trim(),
      _shipping_address: form.address.trim(),
      _notes: form.notes.trim() || null,
      _items: items.map(i => ({ variant_id: i.variant_id, quantity: i.quantity })),
    });
    setLoading(false);

    if (error || !data) {
      waWindow?.close();
      toast.error(error?.message || "Error al procesar el pedido");
      return;
    }

    // El mensaje usa los precios y el total calculados por el servidor, no los
    // del carrito local (que pueden estar desactualizados o manipulados).
    const order = data as unknown as ServerOrder;
    const lines = order.items.map(i =>
      `• ${i.product_title} (T:${i.size} / ${i.color}) x${i.quantity} — $${(Number(i.unit_price) * i.quantity).toLocaleString("es-MX")}`
    ).join("\n");
    const serverTotal = Number(order.total);

    const msg = `🛍️ *Nuevo Pedido — V' Boutique*\n\n👤 ${form.name.trim()}\n📞 ${form.phone.trim()}\n📍 ${form.address.trim()}${form.notes.trim() ? `\n📝 ${form.notes.trim()}` : ""}\n\n*Productos:*\n${lines}\n\n*Total: $${serverTotal.toLocaleString("es-MX")} MXN*\n\nID Pedido: ${order.order_id}`;
    const url = buildWhatsAppUrl(msg);

    if (serverTotal !== total) {
      toast.info(`El total se actualizó a $${serverTotal.toLocaleString("es-MX")} MXN con los precios vigentes.`);
    }

    clear();
    toast.success("¡Pedido creado! Confirma por WhatsApp.");
    if (waWindow) {
      waWindow.location.href = url;
      navigate("/");
    } else {
      window.location.href = url;
    }
  };

  return (
    <Layout>
      <section className="container py-12 md:py-16 max-w-2xl">
        <h1 className="font-serif text-4xl md:text-5xl text-primary mb-2">Finalizar pedido</h1>
        <p className="text-muted-foreground mb-8 text-sm">
          Completa tus datos. Al enviar abriremos WhatsApp con Verenice para coordinar pago y envío.
        </p>

        <form onSubmit={submit} className="space-y-5">
          <div>
            <Label htmlFor="name">Nombre completo *</Label>
            <Input id="name" value={form.name} onChange={set("name")} required minLength={2} maxLength={120} autoComplete="name" />
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="phone">Teléfono *</Label>
              <Input id="phone" type="tel" value={form.phone} onChange={set("phone")} required maxLength={25} autoComplete="tel" />
            </div>
          </div>
          <div>
            <Label htmlFor="address">Dirección de envío *</Label>
            <Textarea id="address" value={form.address} onChange={set("address")} required minLength={5} maxLength={500} rows={3} autoComplete="street-address" />
          </div>
          <div>
            <Label htmlFor="notes">Notas (opcional)</Label>
            <Textarea id="notes" value={form.notes} onChange={set("notes")} maxLength={1000} rows={2} />
          </div>

          <div className="border-t border-border pt-5 flex justify-between">
            <span className="text-sm uppercase tracking-widest text-muted-foreground">Total</span>
            <span className="font-serif text-2xl text-primary">${total.toLocaleString("es-MX")} MXN</span>
          </div>

          <Button type="submit" disabled={loading} size="lg" className="w-full bg-primary text-primary-foreground uppercase tracking-widest text-xs">
            {loading ? "Procesando…" : "Enviar pedido por WhatsApp"}
          </Button>
        </form>
      </section>
    </Layout>
  );
};

export default Checkout;
