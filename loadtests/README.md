# Pruebas de carga (k6)

Objetivo: **50 personas comprando al mismo tiempo** sin que la página se sienta lenta.

## Por qué la arquitectura aguanta

| Capa | Qué la protege | Carga con 50 usuarias |
| --- | --- | --- |
| HTML, JS, CSS, fuentes, imágenes del diseño | CDN de Vercel. Los archivos con hash se cachean 1 año (`immutable`) y el navegador no los vuelve a pedir | ~0 en el servidor |
| Catálogo (Supabase REST) | Paginado de 24 en 24 con solo las columnas de la tarjeta, índices parciales (`is_active`, colección, `created_at`) y RLS que evalúa `auth.uid()` una vez por consulta | ~10 peticiones/s |
| Navegación interna | React Query comparte caché 2 min entre páginas; al tocar una tarjeta se precarga el producto y la ficha se pinta con los datos de la lista | Cada página vista ≠ una consulta |
| Fotos de productos | Se comprimen en el navegador antes de subirse: ~180 KB la grande y ~45 KB la miniatura, con caché de 1 año | La cuadrícula usa miniaturas |
| Pedidos | Una sola RPC transaccional que bloquea las variantes en orden (sin deadlocks) y valida stock, precio y límites en el servidor | Pocas por minuto |
| Bundle de la tienda | 113 KB gzip; el cliente completo de Supabase (auth/storage) y jsPDF solo se descargan en `/admin` | Carga rápida en 4G |

Una recorrida típica (inicio → colección → 2 productos → bolsa) toma ~25 s y hace ~13 peticiones, de las cuales ~6 van a Supabase. 50 usuarias simultáneas ≈ **16 peticiones/s en total**, muy por debajo de lo que soporta el plan gratuito de Supabase.

## Instalar k6

Windows: `winget install k6 --source winget` · macOS: `brew install k6`

## 1. Navegación (solo lectura) — `browse.js`

```bash
k6 run \
  -e BASE_URL=https://tu-dominio.com \
  -e SUPABASE_URL=https://TU-PROYECTO.supabase.co \
  -e SUPABASE_KEY=sb_publishable_xxx \
  loadtests/browse.js
```

- Sube a 50 usuarias en 30 s, mantiene 3 min y baja. Ajusta con `-e VUS=80 -e HOLD=5m`.
- `SUPABASE_KEY` es la clave **publicable** (la misma que usa la página). Nunca uses la `service_role`.
- Pasa si: p95 < 800 ms en páginas y API, ficha de producto p95 < 600 ms, < 1 % de errores.
- Es solo lectura, pero **avisa antes de correrla contra producción** y hazlo en horario de poco tráfico.

Para probar en local contra el build: `npm run build && npm run preview` y usa `BASE_URL=http://[::1]:4173` (vite escucha en IPv6).

## 2. Pedidos simultáneos — `checkout.js` (solo staging)

Crea pedidos reales y descuenta stock. Úsalo **solo en un proyecto de Supabase de pruebas** con las migraciones aplicadas y algunos productos con stock.

```bash
k6 run -e ALLOW_WRITES=yes \
  -e SUPABASE_URL=https://STAGING.supabase.co \
  -e SUPABASE_KEY=sb_publishable_xxx \
  -e RATE=2 -e DURATION=1m \
  loadtests/checkout.js
```

Resultados esperados:

- `orders_placed` > 0 y `order_rpc_ms` p95 < 1.5 s.
- `orders_rejected_stock` sube cuando se acaba el stock: es **correcto** (no se sobrevende).
- `orders_rejected_rate_limit` > 0: el 10 % de iteraciones reusa la misma dirección y el límite de 3 pedidos pendientes lo frena.
- `orders_unexpected_error` = 0.

Limpieza en staging (SQL Editor). Devuelve el stock y marca los pedidos como cancelados:

```sql
begin;
update public.product_variants pv
set stock = pv.stock + t.qty
from (
  select oi.variant_id, sum(oi.quantity) as qty
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where o.notes = 'k6 load test' and o.status = 'pending'
  group by oi.variant_id
) t
where pv.id = t.variant_id;

update public.orders set status = 'cancelled'
where notes = 'k6 load test' and status = 'pending';
commit;
```

> `set_order_status` no sirve aquí: exige sesión de admin y en el SQL Editor no hay usuario.
> También puedes cancelarlos uno por uno desde el panel (Pedidos → Cancelar pedido).

## 3. Base de datos (sin red) — `npm test`

`supabase/tests/database.test.ts` aplica todas las migraciones en PGlite (Postgres en memoria) y comprueba el RPC de pedidos, los límites, la cancelación con devolución de stock, las políticas RLS, los límites del bucket y que las políticas usan InitPlan (`(select auth.uid())`).

## Validación hecha

Con un PostgREST simulado (latencia 20–60 ms) y `vite preview`, 50 usuarias durante 40 s:
0 % de errores, API p95 68 ms, páginas p95 6 ms, ~16 peticiones/s. Esto valida el script y el
servidor estático; la cifra real de Supabase se obtiene corriendo `browse.js` contra el proyecto.
