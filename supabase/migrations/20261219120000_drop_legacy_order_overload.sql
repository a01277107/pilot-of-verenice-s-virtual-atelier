-- Elimina una sobrecarga vieja de create_order_with_items que no viene de este repo.
--
-- En producción existía, además de la versión de 20261217120000_harden_orders.sql
-- (TEXT, TEXT, TEXT, TEXT, JSONB) -> JSONB, otra con firma
-- (TEXT, TEXT, JSONB, TEXT, TEXT) -> UUID creada directo en la base. Ambas usan los
-- mismos nombres de parámetro, así que la llamada de PostgREST con argumentos
-- nombrados (db.rpc) fallaba con "Could not choose the best candidate function".
-- Sin CASCADE: si algo dependiera de ella, la migración falla en vez de borrarlo.

DROP FUNCTION IF EXISTS public.create_order_with_items(TEXT, TEXT, JSONB, TEXT, TEXT);

-- PostgREST guarda en caché las firmas de las funciones.
NOTIFY pgrst, 'reload schema';
