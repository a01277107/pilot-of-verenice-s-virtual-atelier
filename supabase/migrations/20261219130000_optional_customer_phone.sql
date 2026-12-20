-- El teléfono del cliente pasa a ser opcional.
--
-- El pedido se envía desde el WhatsApp del cliente, así que la tienda ya no lo pide.
-- Se conserva la firma de create_order_with_items: la versión anterior del front,
-- que sí manda teléfono, sigue funcionando mientras se despliega la nueva.

ALTER TABLE public.orders ALTER COLUMN customer_phone DROP NOT NULL;

CREATE OR REPLACE FUNCTION public.create_order_with_items(
  _customer_name TEXT,
  _customer_phone TEXT,
  _shipping_address TEXT,
  _notes TEXT,
  _items JSONB
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _max_lines CONSTANT INT := 30;
  _max_qty_per_variant CONSTANT INT := 20;
  _max_pending CONSTANT INT := 3;

  _name TEXT := btrim(coalesce(_customer_name, ''));
  _phone TEXT := nullif(btrim(coalesce(_customer_phone, '')), '');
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
  -- Opcional: la tienda ya no lo pide. Si llega, debe ser válido.
  IF _phone IS NOT NULL THEN
    _phone_digits := regexp_replace(_phone, '\D', '', 'g');
    IF _phone !~ '^\+?[0-9 ()-]{7,25}$' OR char_length(_phone_digits) NOT BETWEEN 7 AND 15 THEN
      RAISE EXCEPTION 'Teléfono inválido';
    END IF;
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

  -- Límite de pedidos pendientes (mitiga el acaparamiento de stock).
  -- Con teléfono se comparan los últimos 10 dígitos; sin él, nombre y dirección
  -- sin distinguir mayúsculas ni espacios repetidos.
  SELECT count(*) INTO _recent
    FROM public.orders o
   WHERE o.status = 'pending'
     AND o.created_at > now() - interval '24 hours'
     AND CASE
           WHEN _phone IS NOT NULL THEN
             right(regexp_replace(o.customer_phone, '\D', '', 'g'), 10) = right(_phone_digits, 10)
           ELSE
             lower(regexp_replace(btrim(o.customer_name), '\s+', ' ', 'g')) = lower(regexp_replace(_name, '\s+', ' ', 'g'))
             AND lower(regexp_replace(btrim(o.shipping_address), '\s+', ' ', 'g')) = lower(regexp_replace(_address, '\s+', ' ', 'g'))
         END;
  IF _recent >= _max_pending THEN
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
