import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { Product } from "@/types/shop";
import { Gem } from "lucide-react";
import jewelryImg from "@/assets/jewelry-hero.jpg";
import { buildWhatsAppUrl } from "@/config/site";

const Jewelry = () => {
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    document.title = "Joyería de Lujo — V' Boutique";
    supabase.from("products").select("*").eq("is_active", true).eq("is_jewelry", true)
      .order("created_at", { ascending: false })
      .then(({ data }) => { if (data) setProducts(data as Product[]); });
  }, []);

  const generalMsg = "Hola Verenice 👋, me interesa solicitar una exhibición privada en domicilio de su colección de joyería en oro y plata.";

  return (
    <Layout>
      {/* Hero Joyería */}
      <section className="relative bg-primary text-primary-foreground py-16 md:py-24">
        <div className="container grid md:grid-cols-2 gap-10 items-center">
          <div>
            <Gem className="h-8 w-8 text-accent mb-4" />
            <span className="text-xs uppercase tracking-[0.3em] text-accent">Colección Privada</span>
            <h1 className="font-serif text-4xl md:text-6xl mt-3 text-balance">
              Joyería en Oro y Plata
            </h1>
            <p className="mt-5 text-primary-foreground/80 leading-relaxed max-w-md">
              Una selección íntima de piezas en metales preciosos. Reserva una visita personalizada y vive la experiencia desde la comodidad de tu hogar.
            </p>
            <Button asChild size="lg" className="mt-8 bg-gradient-gold text-accent-foreground shadow-gold uppercase tracking-widest text-xs">
              <a href={buildWhatsAppUrl(generalMsg)} target="_blank" rel="noopener noreferrer">
                Solicitar exhibición privada en domicilio
              </a>
            </Button>
          </div>
          <div className="aspect-square overflow-hidden shadow-elegant">
            <img src={jewelryImg} alt="Joyería de lujo" loading="lazy" width={1536} height={1024} className="h-full w-full object-cover" />
          </div>
        </div>
      </section>

      {/* Piezas */}
      <section className="container py-16 md:py-20">
        <div className="text-center mb-10">
          <h2 className="font-serif text-3xl md:text-4xl text-primary">Piezas seleccionadas</h2>
          <p className="text-sm text-muted-foreground mt-2">Cada pieza puede solicitarse para exhibición privada.</p>
        </div>

        {products.length === 0 ? (
          <p className="text-center text-muted-foreground italic py-12">
            Pronto compartiremos las piezas disponibles. Mientras tanto, puedes solicitar una exhibición privada.
          </p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-10">
            {products.map(p => {
              const img = p.ai_image_url || p.flat_image_url;
              return (
                <Link key={p.id} to={`/producto/${p.id}`} className="group block">
                  <div className="aspect-square bg-secondary overflow-hidden mb-3">
                    {img && <img src={img} alt={p.title} className="h-full w-full object-cover transition-smooth group-hover:scale-105" loading="lazy" />}
                  </div>
                  <h3 className="font-serif text-base text-foreground group-hover:text-primary transition-smooth">{p.title}</h3>
                  <span className="text-xs uppercase tracking-widest text-accent mt-1 inline-block">
                    {p.category === "joyeria_oro" ? "Oro" : "Plata"}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </Layout>
  );
};

export default Jewelry;
