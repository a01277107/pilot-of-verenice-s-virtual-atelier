import { useEffect, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useChristmasEnabled } from "@/hooks/useChristmasEnabled";
import { Layout } from "@/components/Layout";
import { ProductCard } from "@/components/ProductCard";
import {
  Product, Season, ProductCategory, SEASON_LABELS,
  CATEGORY_LABELS, SPRING_SUMMER_CATS, FALL_WINTER_CATS,
} from "@/types/shop";
import { Button } from "@/components/ui/button";

interface Props { season: Season; }

const SeasonPage = ({ season }: Props) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<ProductCategory | "all">("all");
  const params = useParams();
  const { enabled: xmasEnabled, loading: xmasLoading } = useChristmasEnabled();

  const cats = season === "primavera_verano"
    ? SPRING_SUMMER_CATS
    : season === "otono_invierno"
      ? FALL_WINTER_CATS
      : [...FALL_WINTER_CATS];

  useEffect(() => {
    document.title = `${SEASON_LABELS[season]} — V' Boutique`;
  }, [season]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      let q = supabase.from("products").select("*").eq("is_active", true);
      if (season === "navidad") {
        q = q.eq("is_christmas", true);
      } else {
        q = q.eq("season", season).eq("is_christmas", false);
      }
      const { data, error } = await q.order("created_at", { ascending: false });
      if (!error && data) setProducts(data as Product[]);
      setLoading(false);
    };
    load();
  }, [season, params]);

  const filtered = filter === "all" ? products : products.filter(p => p.category === filter);

  if (season === "navidad" && !xmasLoading && !xmasEnabled) {
    return <Navigate to="/" replace />;
  }

  return (
    <Layout>
      <section className="container py-12 md:py-20">
        <div className="text-center mb-10">
          <span className="text-xs uppercase tracking-[0.3em] text-accent">Colección</span>
          <h1 className="font-serif text-4xl md:text-6xl text-primary mt-3">
            {SEASON_LABELS[season]}
          </h1>
        </div>

        {season !== "navidad" && (
          <div className="flex flex-wrap justify-center gap-2 mb-10">
            <Button
              variant={filter === "all" ? "default" : "outline"}
              size="sm"
              onClick={() => setFilter("all")}
              className="text-xs uppercase tracking-widest"
            >
              Todo
            </Button>
            {cats.map(c => (
              <Button
                key={c}
                variant={filter === c ? "default" : "outline"}
                size="sm"
                onClick={() => setFilter(c)}
                className="text-xs uppercase tracking-widest"
              >
                {CATEGORY_LABELS[c]}
              </Button>
            ))}
          </div>
        )}

        {loading ? (
          <p className="text-center text-muted-foreground py-20">Cargando…</p>
        ) : filtered.length === 0 ? (
          <p className="text-center text-muted-foreground py-20 italic">
            Pronto tendremos nuevas piezas en esta colección.
          </p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-10">
            {filtered.map(p => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </section>
    </Layout>
  );
};

export default SeasonPage;
