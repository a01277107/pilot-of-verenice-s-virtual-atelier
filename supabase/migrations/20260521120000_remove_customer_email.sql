-- Remove email from orders and checkout RPC
ALTER TABLE public.orders
DROP COLUMN IF EXISTS customer_email;

-- Replace previous function signature that accepted _customer_email
DROP FUNCTION IF EXISTS public.create_order_with_items(TEXT, TEXT, TEXT, TEXT, TEXT, JSONB);

CREATE OR REPLACE FUNCTION public.create_order_with_items(
  _customer_name TEXT,
  _customer_phone TEXT,
  _shipping_address TEXT,
  _notes TEXT,
  _items JSONB
) RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _order_id UUID;
  _item JSONB;
  _variant RECORD;
  _total NUMERIC(10,2) := 0;
BEGIN
  FOR _item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    SELECT pv.id, pv.stock, pv.size, pv.color, p.title, p.price
      INTO _variant FROM public.product_variants pv
      JOIN public.products p ON p.id = pv.product_id
      WHERE pv.id = (_item->>'variant_id')::uuid FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Variante no encontrada';
    END IF;

    IF _variant.stock < (_item->>'quantity')::int THEN
      RAISE EXCEPTION 'Stock insuficiente para %', _variant.title;
    END IF;

    _total := _total + (_variant.price * (_item->>'quantity')::int);
  END LOOP;

  INSERT INTO public.orders(customer_name, customer_phone, shipping_address, notes, total)
  VALUES (_customer_name, _customer_phone, _shipping_address, _notes, _total)
  RETURNING id INTO _order_id;

  FOR _item IN SELECT * FROM jsonb_array_elements(_items) LOOP
    SELECT pv.id, pv.stock, pv.size, pv.color, p.title, p.price
      INTO _variant FROM public.product_variants pv
      JOIN public.products p ON p.id = pv.product_id
      WHERE pv.id = (_item->>'variant_id')::uuid;

    INSERT INTO public.order_items(order_id, variant_id, product_title, size, color, quantity, unit_price)
    VALUES (
      _order_id,
      _variant.id,
      _variant.title,
      _variant.size,
      _variant.color,
      (_item->>'quantity')::int,
      _variant.price
    );

    UPDATE public.product_variants
    SET stock = stock - (_item->>'quantity')::int
    WHERE id = _variant.id;
  END LOOP;

  RETURN _order_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_order_with_items(TEXT, TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;
