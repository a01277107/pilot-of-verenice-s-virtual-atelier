import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles, Gem } from "lucide-react";
import heroImg from "@/assets/hero-boutique.jpg";
import jewelryImg from "@/assets/jewelry-hero.jpg";

const Index = () => {
  useEffect(() => {
    document.title = "V' Boutique by Verenice — Moda y Joyería de Lujo";
    const meta = document.querySelector('meta[name="description"]');
    const desc =
      "Boutique exclusiva de moda femenina y joyería en oro y plata. Colecciones de temporada, edición navideña y exhibiciones privadas.";
    if (meta) meta.setAttribute("content", desc);
  }, []);

  return (
    <Layout>
      {/* HERO */}
      <section className="relative h-[85vh] min-h-[560px] w-full overflow-hidden">
        <img
          src={heroImg}
          alt="Modelo con vestido borgoña V' Boutique"
          width={1536}
          height={1024}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
        <div className="container relative h-full flex flex-col justify-end pb-16 md:pb-24">
          <div className="max-w-2xl animate-fade-in">
            <span className="text-xs uppercase tracking-[0.3em] text-accent mb-4 block">Nueva temporada</span>
            <h1 className="font-serif text-5xl md:text-7xl text-primary leading-[1.05] text-balance">
              Actualiza tu look
            </h1>
            <p className="mt-6 text-base md:text-lg text-foreground/80 max-w-lg leading-relaxed">
              Descubre la selección de temporada y renueva tu estilo con prendas esenciales y accesorios únicos.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button
                asChild
                size="lg"
                className="bg-primary text-primary-foreground hover:bg-primary-glow uppercase tracking-widest text-xs"
              >
                <Link to="/primavera-verano">
                  Ver colección <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="border-primary text-primary uppercase tracking-widest text-xs"
              >
                <Link to="/joyeria">Accesorios</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* COLECCIONES */}
      <section className="container py-20 md:py-28">
        <div className="text-center mb-14">
          <span className="text-xs uppercase tracking-[0.3em] text-accent">Explora</span>
          <h2 className="font-serif text-3xl md:text-5xl text-primary mt-3">Nuestras Colecciones</h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {[
            { to: "/primavera-verano", title: "Primavera / Verano", desc: "Ligereza, frescura y color." },
            { to: "/otono-invierno", title: "Otoño / Invierno", desc: "Capas, texturas y calidez." },
            { to: "/navidad", title: "Edición Navideña", desc: "Brillo para celebrar." },
          ].map((c) => (
            <Link key={c.to} to={c.to} className="group block">
              <div className="aspect-[4/5] bg-gradient-to-br from-secondary to-muted relative overflow-hidden flex items-end p-8 shadow-soft transition-smooth group-hover:shadow-elegant">
                <div className="absolute inset-0 bg-gradient-overlay" />
                <Sparkles className="absolute top-6 right-6 h-5 w-5 text-accent" />
                <div className="relative">
                  <h3 className="font-serif text-2xl md:text-3xl text-primary">{c.title}</h3>
                  <p className="text-sm text-foreground/70 mt-2">{c.desc}</p>
                  <span className="inline-flex items-center mt-4 text-xs uppercase tracking-widest text-primary">
                    Descubrir <ArrowRight className="ml-2 h-3 w-3" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* JOYERÍA */}
      <section className="bg-primary text-primary-foreground py-20 md:py-28">
        <div className="container grid md:grid-cols-2 gap-12 items-center">
          <div className="order-2 md:order-1">
            <Gem className="h-8 w-8 text-accent mb-4" />
            <span className="text-xs uppercase tracking-[0.3em] text-accent">Exclusivo</span>
            <h2 className="font-serif text-3xl md:text-5xl mt-3 text-balance">Joyería en Oro y Plata</h2>
            <p className="mt-5 text-primary-foreground/80 leading-relaxed max-w-md">
              Una selección íntima de piezas en metales preciosos. Disponible solo para exhibición privada en domicilio.
            </p>
            <Button
              asChild
              size="lg"
              className="mt-8 bg-gradient-gold text-accent-foreground hover:opacity-90 shadow-gold uppercase tracking-widest text-xs"
            >
              <Link to="/joyeria">Solicitar exhibición privada</Link>
            </Button>
          </div>
          <div className="order-1 md:order-2 aspect-square overflow-hidden shadow-elegant">
            <img
              src={jewelryImg}
              alt="Joyería de lujo en oro y plata"
              loading="lazy"
              width={1536}
              height={1024}
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>
    </Layout>
  );
};

export default Index;
