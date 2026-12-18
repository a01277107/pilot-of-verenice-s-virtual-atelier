-- Endurece la creación de pedidos y agrega gestión de estado con devolución de stock.
--
-- Cambios:
--   * create_order_with_items valida datos del cliente, rechaza productos ocultos
--     o de joyería, agrupa variantes repetidas, limita cantidades, aplica un límite
--     de pedidos pendientes por teléfono y devuelve el resumen calculado por el
--     servidor (precios y total reales) para construir el mensaje de WhatsApp.
--   * orders.status solo admite 'pending' | 'confirmed' | 'cancelled'.
--   * set_order_status (solo admin) cambia el estado; al cancelar devuelve el stock.
--     Se elimina el UPDATE directo sobre orders para que no se pueda cancelar sin
--     devolver stock ni modificar totales a mano.

-- 1) Estados válidos ---------------------------------------------------------
-- NOT VALID: se aplica a escrituras nuevas sin fallar por filas históricas.
ALTER TABLE public.orders
  ADD CONSTRAINT orders_status_check
  CHECK (status IN ('pending', 'confirmed', 'cancelled')) NOT VALID;

-- 2) Cambios de pedido solo vía set_order_status ------------------------------
DROP POLICY IF EXISTS "Admins update orders" ON public.orders;

-- 3) create_order_with_items endurecida --------------------------------------
-- Cambia el tipo de retorno (UUID -> JSONB), por eso se elimina primero.
DROP FUNCTION IF EXISTS public.create_order_with_items(TEXT, TEXT, TEXT, TEXT, JSONB);

CREATE FUNCTION public.create_order_with_items(
  _customer_name TEXT,
  _customer_phone TEXT,
  _shipping_address TEXT,
  _notes TEXT,
  _items JSONB
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _max_lines CONSTANT INT := 30;
  _max_qty_per_variant CONSTANT INT := 20;
  _max_pending_per_phone CONSTANT INT := 3;

  _name TEXT := btrim(coalesce(_customer_name, ''));
  _phone TEXT := btrim(coalesce(_customer_phone, ''));
  _phone_digits TEXT;
  _address TEXT := btrim(coalesce(_shipping_address, ''));
  _clean_notes TEXT := nullif(btrim(coalesce(_notes, '')), '');

  _elem JSONB;
  _req RECORD;
  _v RECORD;
  _line JSONB;
  _lines JSONB := '[]'::jsonb;
  _total NUMERIC(10,2) := 0;
  _recent INT;
  _order_id UUID;
BEGIN
  -- Datos del cliente
  IF char_length(_name) NOT BETWEEN 2 AND 120 THEN
    RAISE EXCEPTION 'Nombre inválido';
  END IF;
  IF _phone !~ '^\+?[0-9 ()-]{7,25}$' THEN
    RAISE EXCEPTION 'Teléfono inválido';
  END IF;
  _phone_digits := regexp_replace(_phone, '\D', '', 'g');
  IF char_length(_phone_digits) NOT BETWEEN 7 AND 15 THEN
    RAISE EXCEPTION 'Teléfono inválido';
  END IF;
  IF char_length(_address) NOT BETWEEN 5 AND 500 THEN
    RAISE EXCEPTION 'Dirección inválida';
  END IF;
  IF _clean_notes IS NOT NULL AND char_length(_clean_notes) > 1000 THEN
    RAISE EXCEPTION 'Las notas son demasiado largas';
  END IF;

  -- Forma del carrito
  IF _items IS NULL OR jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 THEN
    RAISE EXCEPTION 'El pedido no tiene productos';
  END IF;
  IF jsonb_array_length(_items) > _max_lines THEN
    RAISE EXCEPTION 'Demasiados productos en un solo pedido';
  END IF;
  FOR _elem IN SELECT * FROM jsonb_array_elements(_items) LOOP
    IF jsonb_typeof(_elem) <> 'object'
       OR coalesce(_elem->>'variant_id', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       OR coalesce(_elem->>'quantity', '') !~ '^[0-9]{1,4}$'
       OR (_elem->>'quantity')::int < 1 THEN
      RAISE EXCEPTION 'Producto inválido en el carrito';
    END IF;
  END LOOP;

  -- Límite de pedidos pendientes por teléfono (mitiga el acaparamiento de stock).
  -- Se comparan los últimos 10 dígitos para que '+52 772…' y '772…' cuenten igual.
  SELECT count(*) INTO _recent
    FROM public.orders o
   WHERE o.status = 'pending'
     AND o.created_at > now() - interval '24 hours'
     AND right(regexp_replace(o.customer_phone, '\D', '', 'g'), 10) = right(_phone_digits, 10);
  IF _recent >= _max_pending_per_phone THEN
    RAISE EXCEPTION 'Ya tienes pedidos pendientes. Escríbenos por WhatsApp para confirmarlos.';
  END IF;

  -- Validar variantes (agrupadas y bloqueadas en orden estable para evitar deadlocks)
  FOR _req IN
    SELECT (e->>'variant_id')::uuid AS variant_id, sum((e->>'quantity')::int) AS quantity
      FROM jsonb_array_elements(_items) e
     GROUP BY 1
     ORDER BY 1
  LOOP
    IF _req.quantity > _max_qty_per_variant THEN
      RAISE EXCEPTION 'Cantidad máxima por producto: %', _max_qty_per_variant;
    END IF;

    SELECT pv.id, pv.stock, pv.size, pv.color, p.title, p.price, p.is_active, p.is_jewelry
      INTO _v
      FROM public.product_variants pv
      JOIN public.products p ON p.id = pv.product_id
     WHERE pv.id = _req.variant_id
       FOR UPDATE OF pv;

    IF NOT FOUND OR NOT _v.is_active OR _v.is_jewelry THEN
      RAISE EXCEPTION 'Uno de los productos ya no está disponible';
    END IF;
    IF _v.stock < _req.quantity THEN
      RAISE EXCEPTION 'Stock insuficiente para % (%/%)', _v.title, _v.size, _v.color;
    END IF;

    _total := _total + (_v.price * _req.quantity);
    _lines := _lines || jsonb_build_array(jsonb_build_object(
      'variant_id', _v.id,
      'product_title', _v.title,
      'size', _v.size,
      'color', _v.color,
      'quantity', _req.quantity,
      'unit_price', _v.price
    ));
  END LOOP;

  INSERT INTO public.orders(customer_name, customer_phone, shipping_address, notes, total)
  VALUES (_name, _phone, _address, _clean_notes, _total)
  RETURNING id INTO _order_id;

  FOR _line IN SELECT * FROM jsonb_array_elements(_lines) LOOP
    INSERT INTO public.order_items(order_id, variant_id, product_title, size, color, quantity, unit_price)
    VALUES (
      _order_id,
      (_line->>'variant_id')::uuid,
      _line->>'product_title',
      _line->>'size',
      _line->>'color',
      (_line->>'quantity')::int,
      (_line->>'unit_price')::numeric
    );

    UPDATE public.product_variants
       SET stock = stock - (_line->>'quantity')::int
     WHERE id = (_line->>'variant_id')::uuid;
  END LOOP;

  RETURN jsonb_build_object('order_id', _order_id, 'total', _total, 'items', _lines);
END;
$$;

REVOKE ALL ON FUNCTION public.create_order_with_items(TEXT, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_order_with_items(TEXT, TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;

-- 4) Cambio de estado de pedido (solo admin) ---------------------------------
CREATE OR REPLACE FUNCTION public.set_order_status(_order_id UUID, _status TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _current TEXT;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'No autorizado' USING ERRCODE = '42501';
  END IF;
  IF _status NOT IN ('pending', 'confirmed', 'cancelled') THEN
    RAISE EXCEPTION 'Estado inválido';
  END IF;

  SELECT status INTO _current FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pedido no encontrado';
  END IF;
  IF _current = _status THEN
    RETURN;
  END IF;
  IF _current = 'cancelled' THEN
    RAISE EXCEPTION 'Un pedido cancelado no puede reactivarse';
  END IF;

  IF _status = 'cancelled' THEN
    -- Devolver stock (agrupado por si el pedido repite variante)
    UPDATE public.product_variants pv
       SET stock = pv.stock + s.quantity
      FROM (
        SELECT variant_id, sum(quantity) AS quantity
          FROM public.order_items
         WHERE order_id = _order_id
         GROUP BY variant_id
      ) s
     WHERE pv.id = s.variant_id;
  END IF;

  UPDATE public.orders SET status = _status WHERE id = _order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.set_order_status(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_order_status(UUID, TEXT) TO authenticated;
