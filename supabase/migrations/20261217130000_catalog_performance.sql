-- Rendimiento del catálogo y endurecimiento del bucket de imágenes.
--
--   * Índices para las consultas reales de la tienda y del panel.
--   * Políticas RLS reescritas con (SELECT ...) alrededor de auth.uid() y has_role():
--     Postgres las evalúa una vez por consulta (initPlan) en lugar de una vez por
--     fila, que es la recomendación de Supabase para tablas que crecen.
--   * Las variantes solo son visibles si su producto lo es (antes cualquiera podía
--     listar variantes y stock de productos ocultos).
--   * El bucket "products" acepta solo WebP/JPEG de hasta 1 MB: las imágenes se
--     comprimen en el navegador antes de subirse.

-- 1) Índices -------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS products_collection_idx
  ON public.products (season, is_christmas, created_at DESC) WHERE is_active;
CREATE INDEX IF NOT EXISTS products_jewelry_idx
  ON public.products (created_at DESC) WHERE is_active AND is_jewelry;
CREATE INDEX IF NOT EXISTS products_created_at_idx
  ON public.products (created_at DESC);
CREATE INDEX IF NOT EXISTS order_items_order_id_idx
  ON public.order_items (order_id);
CREATE INDEX IF NOT EXISTS order_items_variant_id_idx
  ON public.order_items (variant_id);
CREATE INDEX IF NOT EXISTS orders_created_at_idx
  ON public.orders (created_at DESC);
CREATE INDEX IF NOT EXISTS orders_pending_created_at_idx
  ON public.orders (created_at) WHERE status = 'pending';

-- 2) Políticas RLS ---------------------------------------------------------------
-- user_roles
DROP POLICY IF EXISTS "Users view own roles" ON public.user_roles;
DROP POLICY IF EXISTS "Admins manage roles" ON public.user_roles;
CREATE POLICY "Users view own roles" ON public.user_roles
  FOR SELECT USING ((SELECT auth.uid()) = user_id);
CREATE POLICY "Admins manage roles" ON public.user_roles
  FOR ALL USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- products
DROP POLICY IF EXISTS "Anyone views active products" ON public.products;
DROP POLICY IF EXISTS "Admins manage products" ON public.products;
CREATE POLICY "Anyone views active products" ON public.products
  FOR SELECT USING (is_active OR (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admins manage products" ON public.products
  FOR ALL USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- product_variants: visibles solo si el producto es visible para quien consulta
-- (la subconsulta respeta la RLS de products).
DROP POLICY IF EXISTS "Anyone views variants" ON public.product_variants;
DROP POLICY IF EXISTS "Admins manage variants" ON public.product_variants;
CREATE POLICY "Anyone views variants of visible products" ON public.product_variants
  FOR SELECT USING (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_variants.product_id));
CREATE POLICY "Admins manage variants" ON public.product_variants
  FOR ALL USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- orders / order_items (solo lectura para admin; escritura vía funciones)
DROP POLICY IF EXISTS "Admins view orders" ON public.orders;
CREATE POLICY "Admins view orders" ON public.orders
  FOR SELECT USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

DROP POLICY IF EXISTS "Admins view order items" ON public.order_items;
CREATE POLICY "Admins view order items" ON public.order_items
  FOR SELECT USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- site_settings
DROP POLICY IF EXISTS "Admins manage site settings" ON public.site_settings;
CREATE POLICY "Admins manage site settings" ON public.site_settings
  FOR ALL USING ((SELECT public.has_role((SELECT auth.uid()), 'admin')))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- storage.objects (bucket products)
DROP POLICY IF EXISTS "Admins upload product images" ON storage.objects;
DROP POLICY IF EXISTS "Admins update product images" ON storage.objects;
DROP POLICY IF EXISTS "Admins delete product images" ON storage.objects;
CREATE POLICY "Admins upload product images" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'products' AND (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admins update product images" ON storage.objects
  FOR UPDATE USING (bucket_id = 'products' AND (SELECT public.has_role((SELECT auth.uid()), 'admin')));
CREATE POLICY "Admins delete product images" ON storage.objects
  FOR DELETE USING (bucket_id = 'products' AND (SELECT public.has_role((SELECT auth.uid()), 'admin')));

-- 3) Límites del bucket ----------------------------------------------------------
UPDATE storage.buckets
   SET file_size_limit = 1048576,                         -- 1 MB
       allowed_mime_types = ARRAY['image/webp', 'image/jpeg']
 WHERE id = 'products';
