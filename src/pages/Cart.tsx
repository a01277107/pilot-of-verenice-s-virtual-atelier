import { Link } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { useCart } from "@/contexts/CartContext";
import { Trash2, Minus, Plus } from "lucide-react";

const Cart = () => {
  const { items, updateQty, removeItem, total } = useCart();

  return (
    <Layout>
      <section className="container py-12 md:py-16 max-w-4xl">
        <h1 className="font-serif text-4xl md:text-5xl text-primary mb-8">Tu carrito</h1>

        {items.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-muted-foreground italic mb-6">Tu carrito está vacío.</p>
            <Button asChild className="bg-primary text-primary-foreground uppercase tracking-widest text-xs">
              <Link to="/">Explorar colección</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="space-y-6">
              {items.map(item => (
                <div key={item.variant_id} className="flex gap-4 pb-6 border-b border-border">
                  <div className="w-20 h-24 bg-secondary shrink-0 overflow-hidden">
                    {item.image && <img src={item.image} alt={item.product_title} className="h-full w-full object-cover" />}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-serif text-lg text-foreground">{item.product_title}</h3>
                    <p className="text-xs text-muted-foreground mt-1">
                      Talla {item.size} · {item.color}
                    </p>
                    <p className="text-sm mt-2">${item.price.toLocaleString("es-MX")} MXN</p>
                    <div className="flex items-center gap-3 mt-3">
                      <div className="flex items-center border border-border">
                        <button onClick={() => updateQty(item.variant_id, item.quantity - 1)} className="px-2 py-1 hover:bg-secondary">
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-3 text-sm">{item.quantity}</span>
                        <button onClick={() => updateQty(item.variant_id, item.quantity + 1)} className="px-2 py-1 hover:bg-secondary">
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <button onClick={() => removeItem(item.variant_id)} className="text-muted-foreground hover:text-destructive" aria-label="Eliminar">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">${(item.price * item.quantity).toLocaleString("es-MX")}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-8 flex justify-between items-center">
              <span className="text-sm uppercase tracking-widest text-muted-foreground">Total</span>
              <span className="font-serif text-3xl text-primary">${total.toLocaleString("es-MX")} MXN</span>
            </div>

            <Button asChild size="lg" className="mt-8 w-full bg-primary text-primary-foreground uppercase tracking-widest text-xs">
              <Link to="/checkout">Finalizar pedido</Link>
            </Button>
          </>
        )}
      </section>
    </Layout>
  );
};

export default Cart;
