-- Quitar INSERT directo en orders/order_items: solo via función SECURITY DEFINER
DROP POLICY IF EXISTS "Anyone creates orders" ON public.orders;
DROP POLICY IF EXISTS "Anyone creates order items" ON public.order_items;

-- La función create_order_with_items ya es SECURITY DEFINER y evita las RLS.
-- Permitirla a anon y authenticated:
GRANT EXECUTE ON FUNCTION public.create_order_with_items(TEXT,TEXT,TEXT,TEXT,TEXT,JSONB) TO anon, authenticated;