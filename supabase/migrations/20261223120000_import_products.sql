-- Carga de productos por lote desde Excel (panel → Productos).
--
--   * products.sku: código del producto. Opcional (los productos que ya existen no
--     tienen), único y siempre en mayúsculas para que "vb-001" y "VB-001" choquen.
--   * import_products(_rows): una fila por variante. Solo admin. Vuelve a validar
--     todo en el servidor, crea los productos ocultos (aún no tienen foto) y salta
--     los códigos que ya existen. Todo o nada: cualquier error deshace el lote.

-- 1) Código de producto ----------------------------------------------------------
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS sku TEXT;

ALTER TABLE public.products
  ADD CONSTRAINT products_sku_format CHECK (sku IS NULL OR sku ~ '^[A-Z0-9][A-Z0-9._-]{0,39}$');

-- Índice único normal: permite varios NULL (productos anteriores sin código).
CREATE UNIQUE INDEX IF NOT EXISTS products_sku_key ON public.products (sku);

-- 2) Importación -----------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.import_products(_rows JSONB)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _max_rows CONSTANT INT := 500;
  _max_price CONSTANT NUMERIC := 99999999.99;  -- NUMERIC(10,2)
  _max_stock CONSTANT INT := 100000;

  _elem JSONB;
  _n INT := 0;
  _sku TEXT;
  _title TEXT;
  _description TEXT;
  _price NUMERIC;
  _category TEXT;
  _season TEXT;
  _is_jewelry BOOLEAN;
  _is_christmas BOOLEAN;
  _size TEXT;
  _color TEXT;
  _stock NUMERIC;
  _clean JSONB := '[]'::jsonb;

  _bad TEXT;
  _p RECORD;
  _product_id UUID;
  _count INT;
  _products INT := 0;
  _variants INT := 0;
  _skipped TEXT[] := '{}';
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'No autorizado' USING ERRCODE = '42501';
  END IF;

  IF _rows IS NULL OR jsonb_typeof(_rows) <> 'array' OR jsonb_array_length(_rows) = 0 THEN
    RAISE EXCEPTION 'El archivo no tiene filas';
  END IF;
  IF jsonb_array_length(_rows) > _max_rows THEN
    RAISE EXCEPTION 'Máximo % filas por carga', _max_rows;
  END IF;

  -- Cada fila por separado ------------------------------------------------------
  FOR _elem IN SELECT * FROM jsonb_array_elements(_rows) LOOP
    _n := _n + 1;
    IF jsonb_typeof(_elem) <> 'object' THEN
      RAISE EXCEPTION 'Fila %: formato inválido', _n;
    END IF;

    _sku := upper(btrim(coalesce(_elem->>'sku', '')));
    _title := regexp_replace(btrim(coalesce(_elem->>'title', '')), '\s+', ' ', 'g');
    _description := nullif(btrim(coalesce(_elem->>'description', '')), '');
    _category := btrim(coalesce(_elem->>'category', ''));
    _season := nullif(btrim(coalesce(_elem->>'season', '')), '');
    _size := btrim(coalesce(_elem->>'size', ''));
    _color := btrim(coalesce(_elem->>'color', ''));

    IF _sku !~ '^[A-Z0-9][A-Z0-9._-]{0,39}$' THEN
      RAISE EXCEPTION 'Fila %: código inválido', _n;
    END IF;
    IF char_length(_title) NOT BETWEEN 2 AND 200 THEN
      RAISE EXCEPTION 'Fila % (%): título inválido', _n, _sku;
    END IF;
    IF _description IS NOT NULL AND char_length(_description) > 5000 THEN
      RAISE EXCEPTION 'Fila % (%): descripción demasiado larga', _n, _sku;
    END IF;
    IF jsonb_typeof(_elem->'is_jewelry') IS DISTINCT FROM 'boolean'
       OR jsonb_typeof(_elem->'is_christmas') IS DISTINCT FROM 'boolean' THEN
      RAISE EXCEPTION 'Fila % (%): joyería y navidad deben ser sí o no', _n, _sku;
    END IF;
    _is_jewelry := (_elem->>'is_jewelry')::boolean;
    _is_christmas := (_elem->>'is_christmas')::boolean;

    IF jsonb_typeof(_elem->'price') IS DISTINCT FROM 'number' THEN
      RAISE EXCEPTION 'Fila % (%): precio inválido', _n, _sku;
    END IF;
    _price := (_elem->>'price')::numeric;
    IF _price < 0 OR _price > _max_price OR (_price = 0 AND NOT _is_jewelry) OR _price <> round(_price, 2) THEN
      RAISE EXCEPTION 'Fila % (%): precio inválido', _n, _sku;
    END IF;

    IF NOT _category = ANY (enum_range(NULL::public.product_category)::text[]) THEN
      RAISE EXCEPTION 'Fila % (%): categoría inválida', _n, _sku;
    END IF;
    IF _season IS NOT NULL AND NOT _season = ANY (enum_range(NULL::public.season)::text[]) THEN
      RAISE EXCEPTION 'Fila % (%): temporada inválida', _n, _sku;
    END IF;
    IF _is_jewelry <> (_category LIKE 'joyeria\_%') THEN
      RAISE EXCEPTION 'Fila % (%): la categoría no coincide con joyería', _n, _sku;
    END IF;
    IF _is_jewelry AND (_season IS NOT NULL OR _is_christmas) THEN
      RAISE EXCEPTION 'Fila % (%): la joyería no lleva temporada ni navidad', _n, _sku;
    END IF;

    IF char_length(_size) NOT BETWEEN 1 AND 30 OR char_length(_color) NOT BETWEEN 1 AND 50 THEN
      RAISE EXCEPTION 'Fila % (%): talla o color inválido', _n, _sku;
    END IF;
    IF jsonb_typeof(_elem->'stock') IS DISTINCT FROM 'number' THEN
      RAISE EXCEPTION 'Fila % (%): stock inválido', _n, _sku;
    END IF;
    _stock := (_elem->>'stock')::numeric;
    IF _stock < 0 OR _stock > _max_stock OR _stock <> trunc(_stock) THEN
      RAISE EXCEPTION 'Fila % (%): stock inválido', _n, _sku;
    END IF;

    _clean := _clean || jsonb_build_array(jsonb_build_object(
      'n', _n, 'sku', _sku, 'title', _title, 'description', _description,
      'price', _price, 'category', _category, 'season', _season,
      'is_jewelry', _is_jewelry, 'is_christmas', _is_christmas,
      'size', _size, 'color', _color, 'stock', _stock::int
    ));
  END LOOP;

  -- Entre filas -------------------------------------------------------------------
  -- Todas las filas de un código describen el mismo producto.
  SELECT r.sku INTO _bad
    FROM jsonb_to_recordset(_clean) AS r(sku TEXT, title TEXT, description TEXT, price NUMERIC,
                                         category TEXT, season TEXT, is_jewelry BOOLEAN, is_christmas BOOLEAN)
   GROUP BY r.sku
  HAVING count(DISTINCT (r.title, r.description, r.price, r.category, r.season, r.is_jewelry, r.is_christmas)) > 1
   LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'El código % tiene datos distintos entre sus filas', _bad;
  END IF;

  -- Igual que el formulario: talla y color sin distinguir mayúsculas.
  SELECT format('%s %s / %s', r.sku, min(r.size), min(r.color)) INTO _bad
    FROM jsonb_to_recordset(_clean) AS r(sku TEXT, size TEXT, color TEXT)
   GROUP BY r.sku, lower(r.size), lower(r.color)
  HAVING count(*) > 1
   LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'Combinación repetida: %', _bad;
  END IF;

  -- Guardar (en el orden del archivo) ---------------------------------------------
  FOR _p IN
    SELECT * FROM (
      SELECT DISTINCT ON (r.sku) r.*
        FROM jsonb_to_recordset(_clean) AS r(n INT, sku TEXT, title TEXT, description TEXT, price NUMERIC,
                                             category TEXT, season TEXT, is_jewelry BOOLEAN, is_christmas BOOLEAN)
       ORDER BY r.sku, r.n
    ) first_rows
    ORDER BY first_rows.n
  LOOP
    _product_id := NULL;
    -- ON CONFLICT también cubre otra carga simultánea con el mismo código.
    INSERT INTO public.products (sku, title, description, price, category, season, is_jewelry, is_christmas, is_active)
    VALUES (_p.sku, _p.title, _p.description, _p.price, _p.category::public.product_category,
            _p.season::public.season, _p.is_jewelry, _p.is_christmas, false)
    ON CONFLICT (sku) DO NOTHING
    RETURNING id INTO _product_id;

    IF _product_id IS NULL THEN
      _skipped := _skipped || _p.sku;
      CONTINUE;
    END IF;
    _products := _products + 1;

    INSERT INTO public.product_variants (product_id, size, color, stock)
    SELECT _product_id, r.size, r.color, r.stock
      FROM jsonb_to_recordset(_clean) AS r(n INT, sku TEXT, size TEXT, color TEXT, stock INT)
     WHERE r.sku = _p.sku
     ORDER BY r.n;
    GET DIAGNOSTICS _count = ROW_COUNT;
    _variants := _variants + _count;
  END LOOP;

  RETURN jsonb_build_object('products', _products, 'variants', _variants, 'skipped', to_jsonb(_skipped));
END;
$$;

-- En Supabase los privilegios por defecto dan EXECUTE a anon de forma explícita:
-- no basta con quitárselo a PUBLIC.
REVOKE ALL ON FUNCTION public.import_products(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_products(JSONB) TO authenticated;
