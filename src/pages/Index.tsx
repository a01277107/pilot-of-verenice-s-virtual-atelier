import { useEffect } from "react";
import { Link } from "react-router";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { ArrowRight, Sparkles, Gem } from "lucide-react";
import { useSiteSettings } from "@/features/settings/useSiteSettings";
import heroImg from "@/assets/hero-lifestyle.jpg";
import jewelryImg from "@/assets/jewelry-hero.jpg";
import springImg from "@/assets/season-spring.jpg";
import fallImg from "@/assets/season-fall.jpg";
import xmasImg from "@/assets/season-christmas.jpg";

const Index = () => {
  const { christmasEnabled: xmasEnabled } = useSiteSettings();

  useEffect(() => {
    document.title = "V' Boutique by Verenice — Moda y Joyería de Lujo";
    const meta = document.querySelector('meta[name="description"]');
    const desc =
      "Boutique exclusiva de moda femenina y joyería en oro y plata. Colecciones de temporada, edición navideña y exhibiciones privadas.";
    if (meta) meta.setAttribute("content", desc);
  }, []);

  const collections = [
    { to: "/primavera-verano", title: "Primavera / Verano", desc: "Ligereza, frescura y color.", img: springImg },
    { to: "/otono-invierno", title: "Otoño / Invierno", desc: "Capas, texturas y calidez.", img: fallImg },
    ...(xmasEnabled
      ? [{ to: "/navidad", title: "Edición Navideña", desc: "Brillo para celebrar.", img: xmasImg }]
      : []),
  ];

  return (
    <Layout>
      {/* HERO */}
      <section className="relative h-[85vh] min-h-[560px] w-full overflow-hidden">
        <img
          src={heroImg}
          alt="Mujer sonriendo con suéter crema y joyería V' Boutique"
          width={1536}
          height={1024}
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/30 to-background/10" />
        <div className="container relative h-full flex flex-col justify-end pb-16 md:pb-24">
          <div className="max-w-2xl animate-fade-in">
            <span className="text-xs uppercase tracking-[0.3em] text-accent mb-4 block">Nueva temporada</span>
            <h1 className="font-serif text-5xl md:text-7xl text-primary leading-[1.05] text-balance">
              Vístete como te sientes hoy
            </h1>
            <p className="mt-6 text-base md:text-lg text-foreground/80 max-w-lg leading-relaxed">
              Piezas frescas y accesorios que te acompañan en lo cotidiano y en tus mejores momentos.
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

        <div className={`grid gap-6 ${collections.length === 2 ? "md:grid-cols-2 max-w-4xl mx-auto" : "md:grid-cols-3"}`}>
          {collections.map((c) => (
            <Link key={c.to} to={c.to} className="group block">
              <div className="aspect-[4/5] relative overflow-hidden shadow-soft transition-smooth group-hover:shadow-elegant">
                <img
                  src={c.img}
                  alt={c.title}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-background/30 to-transparent" />
                <Sparkles className="absolute top-6 right-6 h-5 w-5 text-accent opacity-90 transition-transform duration-500 group-hover:rotate-12 group-hover:scale-125" />
                <div className="absolute inset-x-0 bottom-0 p-8">
                  <h3 className="font-serif text-2xl md:text-3xl text-primary">{c.title}</h3>
                  <p className="text-sm text-foreground/80 mt-2">{c.desc}</p>
                  <span className="inline-flex items-center mt-4 text-xs uppercase tracking-widest text-primary">
                    Descubrir
                    <ArrowRight className="ml-2 h-3 w-3 transition-transform group-hover:translate-x-1" />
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
