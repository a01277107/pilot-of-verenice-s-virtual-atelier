-- Las colecciones de temporada ahora incluyen piezas marcadas como navideñas
-- (una prenda de otoño/invierno con is_christmas sale en ambas colecciones).
-- El índice anterior empezaba por (season, is_christmas) y ya no sirve para
-- ordenar por fecha dentro de una temporada; se reemplaza por dos parciales.

DROP INDEX IF EXISTS public.products_collection_idx;

CREATE INDEX IF NOT EXISTS products_season_idx
  ON public.products (season, created_at DESC) WHERE is_active AND NOT is_jewelry;
CREATE INDEX IF NOT EXISTS products_christmas_idx
  ON public.products (created_at DESC) WHERE is_active AND is_christmas AND NOT is_jewelry;
