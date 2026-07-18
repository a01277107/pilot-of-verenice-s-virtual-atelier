import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Product, ProductVariant } from "@/types/shop";
import { useCart } from "@/contexts/CartContext";
import { toast } from "sonner";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import { buildWhatsAppUrl } from "@/config/site";

const ProductDetail = () => {
  const { id } = useParams();
  const { addItem } = useCart();
  const [product, setProduct] = useState<Product | null>(null);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [size, setSize] = useState<string>("");
  const [color, setColor] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      setLoading(true);
      const { data: p } = await supabase.from("products").select("*").eq("id", id).maybeSingle();
      const { data: v } = await supabase.from("product_variants").select("*").eq("product_id", id);
      if (p) setProduct(p as Product);
      if (v) setVariants(v as ProductVariant[]);
      setLoading(false);
    };
    load();
  }, [id]);

  useEffect(() => {
    if (product) document.title = `${product.title} — V' Boutique`;
  }, [product]);

  if (loading) return <Layout><p className="container py-20 text-center">Cargando…</p></Layout>;
  if (!product) return <Layout><p className="container py-20 text-center">Producto no encontrado.</p></Layout>;

  const availableVariants = variants.filter(v => v.stock > 0);
  const sizes = Array.from(new Set(availableVariants.map(v => v.size)));
  const colors = Array.from(new Set(availableVariants.filter(v => !size || v.size === size).map(v => v.color)));
  const selectedVariant = availableVariants.find(v => v.size === size && v.color === color);
  const image = product.ai_image_url || product.flat_image_url;

  // Joyería: sin compra directa
  if (product.is_jewelry) {
    const msg = `Hola Verenice 👋, me interesa la pieza de joyería *${product.title}*. ¿Podríamos coordinar una exhibición privada en domicilio?`;
    return (
      <Layout>
        <div className="container py-10 md:py-16 grid md:grid-cols-2 gap-10">
          <div className="aspect-square bg-secondary overflow-hidden">
            {image && <img src={image} alt={product.title} className="h-full w-full object-cover" />}
          </div>
          <div>
            <Link to="/joyeria" className="inline-flex items-center text-sm text-muted-foreground hover:text-primary mb-4">
              <ArrowLeft className="mr-2 h-4 w-4" /> Volver a Joyería
            </Link>
            <span className="text-xs uppercase tracking-[0.3em] text-accent">Pieza exclusiva</span>
            <h1 className="font-serif text-4xl md:text-5xl text-primary mt-3">{product.title}</h1>
            {product.description && (
              <p className="mt-5 text-foreground/80 leading-relaxed">{product.description}</p>
            )}
            <Button asChild size="lg" className="mt-8 bg-gradient-gold text-accent-foreground shadow-gold uppercase tracking-widest text-xs">
              <a href={buildWhatsAppUrl(msg)} target="_blank" rel="noopener noreferrer">
                Solicitar exhibición privada en domicilio
              </a>
            </Button>
          </div>
        </div>
      </Layout>
    );
  }

  const handleAdd = () => {
    if (!selectedVariant) {
      toast.error("Selecciona talla y color");
      return;
    }
    if (selectedVariant.stock < 1) {
      toast.error("Sin stock disponible");
      return;
    }
    addItem({
      variant_id: selectedVariant.id,
      product_id: product.id,
      product_title: product.title,
      size: selectedVariant.size,
      color: selectedVariant.color,
      price: Number(product.price),
      quantity: 1,
      image,
    });
    toast.success("Agregado al carrito");
  };

  return (
    <Layout>
      <div className="container py-10 md:py-16 grid md:grid-cols-2 gap-10">
        <div className="aspect-[3/4] bg-secondary overflow-hidden">
          {image && <img src={image} alt={product.title} className="h-full w-full object-cover" />}
        </div>
        <div>
          <Link to="/" className="inline-flex items-center text-sm text-muted-foreground hover:text-primary mb-4">
            <ArrowLeft className="mr-2 h-4 w-4" /> Seguir explorando
          </Link>
          <h1 className="font-serif text-3xl md:text-5xl text-primary">{product.title}</h1>
          <p className="mt-3 text-2xl text-foreground">${Number(product.price).toLocaleString("es-MX")} MXN</p>

          {product.description && (
            <p className="mt-5 text-foreground/80 leading-relaxed">{product.description}</p>
          )}

          {sizes.length > 0 && (
            <div className="mt-8">
              <p className="text-xs uppercase tracking-widest mb-2 text-muted-foreground">Talla</p>
              <div className="flex flex-wrap gap-2">
                {sizes.map(s => (
                  <button
                    key={s}
                    onClick={() => { setSize(s); setColor(""); }}
                    className={`px-4 py-2 border text-sm transition-smooth ${
                      size === s
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border hover:border-primary"
                    }`}
                  >{s}</button>
                ))}
              </div>
            </div>
          )}

          {colors.length > 0 && (
            <div className="mt-5">
              <p className="text-xs uppercase tracking-widest mb-2 text-muted-foreground">Color</p>
              <div className="flex flex-wrap gap-2">
                {colors.map(c => (
                  <button
                    key={c}
                    onClick={() => setColor(c)}
                    className={`px-4 py-2 border text-sm transition-smooth ${
                      color === c
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border hover:border-primary"
                    }`}
                  >{c}</button>
                ))}
              </div>
            </div>
          )}

          {selectedVariant && (
            <p className="mt-4 text-sm text-muted-foreground">
              {selectedVariant.stock > 0
                ? `${selectedVariant.stock} disponibles`
                : "Sin stock"}
            </p>
          )}

          <Button
            onClick={handleAdd}
            size="lg"
            disabled={!selectedVariant || selectedVariant.stock < 1}
            className="mt-6 w-full md:w-auto bg-primary text-primary-foreground uppercase tracking-widest text-xs"
          >
            <ShoppingBag className="mr-2 h-4 w-4" /> Agregar al carrito
          </Button>
        </div>
      </div>
    </Layout>
  );
};

export default ProductDetail;
