# Diagrama ER - Base de Datos (Supabase)

```mermaid
erDiagram
    AUTH_USERS {
        uuid id PK
    }

    USER_ROLES {
        uuid id PK
        uuid user_id FK
        app_role role
        timestamptz created_at
    }

    PRODUCTS {
        uuid id PK
        text title
        text description
        numeric price
        product_category category
        season season
        text flat_image_url
        text ai_image_url
        boolean is_jewelry
        boolean is_christmas
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }

    PRODUCT_VARIANTS {
        uuid id PK
        uuid product_id FK
        text size
        text color
        int stock
        timestamptz created_at
    }

    ORDERS {
        uuid id PK
        text customer_name
        text customer_phone "opcional"
        text shipping_address
        text notes
        numeric total
        text status
        timestamptz created_at
    }

    ORDER_ITEMS {
        uuid id PK
        uuid order_id FK
        uuid variant_id FK
        text product_title
        text size
        text color
        int quantity
        numeric unit_price
    }

    SITE_SETTINGS {
        text key PK
        jsonb value
        timestamptz updated_at
    }

    STORAGE_BUCKETS {
        text id PK
        text name
        boolean public
    }

    STORAGE_OBJECTS {
        uuid id PK
        text bucket_id FK
        uuid owner
        text name
    }

    AUTH_USERS ||--o{ USER_ROLES : has
    PRODUCTS ||--o{ PRODUCT_VARIANTS : has
    ORDERS ||--o{ ORDER_ITEMS : contains
    PRODUCT_VARIANTS ||--o{ ORDER_ITEMS : sold_as
    STORAGE_BUCKETS ||--o{ STORAGE_OBJECTS : stores

%% Notas de seguridad y negocio:
%% - RLS en user_roles, products, product_variants, orders, order_items, site_settings.
%% - Flujo de compra por funcion SECURITY DEFINER: create_order_with_items(...).
%% - INSERT directo en orders/order_items removido para forzar validacion de stock y total.
%% - Bucket "products" publico para lectura; escritura solo admin.
```

## Alcance funcional

- Roles y permisos: user/admin con helper has_role.
- Catalogo de productos por temporada/categoria y estado activo.
- Inventario por variantes (talla/color/stock).
- Pedidos y lineas de pedido con snapshot de datos comerciales.
- Configuracion global por llave (site_settings), por ejemplo christmas_enabled.
- Storage de imagenes de producto en bucket products.

## Flujo de checkout

1. El frontend envia cliente + items a create_order_with_items.
2. La funcion valida existencia de variantes y stock.
3. Calcula total en backend.
4. Inserta order y order_items.
5. Descuenta stock en product_variants.
6. Responde `{ order_id, total, items }` con los precios del servidor; con eso se arma el mensaje de WhatsApp.

## Reglas añadidas en la reestructuración (2026-12)

Migración `20261217120000_harden_orders.sql`:

- `create_order_with_items` valida nombre (2–120), teléfono (7–15 dígitos), dirección (5–500) y notas (≤ 1000).
- Máximo 30 líneas por pedido y 20 piezas por variante; agrupa variantes repetidas y las bloquea en orden (`FOR UPDATE`) para evitar sobreventa y deadlocks.
- Rechaza productos ocultos y joyería.
- Máximo 3 pedidos pendientes por teléfono en 24 h (compara los últimos 10 dígitos).
- `orders.status` ∈ `pending | confirmed | cancelled`. Ya no se actualiza directo: solo con `set_order_status(order_id, status)` (admin). Cancelar devuelve el stock una vez y es definitivo.

Migración `20261219130000_optional_customer_phone.sql`:

- El teléfono es opcional: la tienda ya no lo pide porque el pedido llega desde el WhatsApp del cliente.
- Sin teléfono, el máximo de 3 pedidos pendientes en 24 h se cuenta por nombre y dirección.

Migración `20261217130000_catalog_performance.sql`:

- Índices para el catálogo (`is_active` + colección, joyería, `created_at`), pedidos pendientes y llaves foráneas de `order_items`.
- Políticas RLS reescritas con `(select auth.uid())` para que se evalúen una vez por consulta.
- Variantes visibles para anónimos solo si su producto está activo.
- Bucket `products`: máximo 1 MB por archivo, solo `image/webp` e `image/jpeg`.

Todo esto está cubierto por `supabase/tests/database.test.ts` (PGlite, sin red).
