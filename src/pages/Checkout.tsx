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
import { buildWhatsAppUrl, SITE } from "@/config/site";

const Checkout = () => {
  const { items, total, clear } = useCart();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: "", phone: "", email: "", address: "", notes: "",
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
    const { data, error } = await supabase.rpc("create_order_with_items", {
      _customer_name: form.name,
      _customer_phone: form.phone,
      _customer_email: form.email || null,
      _shipping_address: form.address,
      _notes: form.notes || null,
      _items: items.map(i => ({ variant_id: i.variant_id, quantity: i.quantity })),
    });
    setLoading(false);

    if (error) {
      toast.error(error.message || "Error al procesar el pedido");
      return;
    }

    // Construir mensaje WhatsApp
    const lines = items.map(i =>
      `• ${i.product_title} (T:${i.size} / ${i.color}) x${i.quantity} — $${(i.price * i.quantity).toLocaleString("es-MX")}`
    ).join("\n");

    const msg = `🛍️ *Nuevo Pedido — V' Boutique*\n\n👤 ${form.name}\n📞 ${form.phone}${form.email ? `\n✉️ ${form.email}` : ""}\n📍 ${form.address}${form.notes ? `\n📝 ${form.notes}` : ""}\n\n*Productos:*\n${lines}\n\n*Total: $${total.toLocaleString("es-MX")} MXN*\n\nID Pedido: ${data}`;

    clear();
    window.open(buildWhatsAppUrl(msg), "_blank");
    toast.success("¡Pedido creado! Confirma por WhatsApp.");
    navigate("/");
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
            <Input id="name" value={form.name} onChange={set("name")} required />
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="phone">Teléfono *</Label>
              <Input id="phone" value={form.phone} onChange={set("phone")} required />
            </div>
            <div>
              <Label htmlFor="email">Email (opcional)</Label>
              <Input id="email" type="email" value={form.email} onChange={set("email")} />
            </div>
          </div>
          <div>
            <Label htmlFor="address">Dirección de envío *</Label>
            <Textarea id="address" value={form.address} onChange={set("address")} required rows={3} />
          </div>
          <div>
            <Label htmlFor="notes">Notas (opcional)</Label>
            <Textarea id="notes" value={form.notes} onChange={set("notes")} rows={2} />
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
