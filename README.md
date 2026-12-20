# V’ Boutique by Verenice

Tienda en línea de moda femenina y joyería. Las clientas eligen piezas, envían su pedido y lo confirman con Verenice por WhatsApp. Sin registro ni pagos en línea.

## Stack

| | |
| --- | --- |
| Front | React 19, TypeScript (strict), Vite 8, React Router 7 |
| Estilos | Tailwind CSS 4 con tokens propios (vino, hueso, dorado), fuentes self-hosted: Newsreader + Instrument Sans |
| Datos | Supabase (Postgres + RLS, Auth, Storage). La tienda usa solo `postgrest-js`; el cliente completo se carga en `/admin` |
| Caché | TanStack Query (2 min compartidos entre páginas, precarga al tocar productos) |
| Pruebas | Vitest (lógica pura + base de datos real en PGlite), k6 (carga) |
| Hosting | Cloudflare Workers, solo archivos estáticos (`wrangler.jsonc`) |

Dependencias de ejecución: 10. Sin librerías de componentes; los controles son elementos nativos accesibles (`src/ui`).

## Empezar

```bash
npm ci
cp .env.example .env    # completa las variables
npm run dev             # http://localhost:8080
```

| Script | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Verifica tipos y genera `dist/` |
| `npm run preview` | Sirve `dist/` con las mismas cabeceras (CSP) que producción |
| `npm test` | Pruebas unitarias y de base de datos (no necesitan red) |
| `npm run typecheck` / `npm run lint` | Tipos y ESLint |
| `npm run load:browse` | Prueba de carga de navegación (ver `loadtests/README.md`) |

## Estructura

```
src/
  app/              rutas y proveedores
  config/           datos de la tienda (WhatsApp, colecciones, menú)
  layout/           encabezado, pie, logo
  ui/               botones, campos, switch, diálogo, imagen
  lib/              supabase (rest + cliente admin), imágenes, formato
  features/
    catalog/        inicio, colecciones, joyería, ficha de producto
    cart/           bolsa (localStorage, sincroniza pestañas, valida stock y precio)
    checkout/       datos de entrega, validación y mensaje de WhatsApp
    settings/       ajustes globales (sección Navidad)
    admin/          login, productos, pedidos, reportes
supabase/
  migrations/       esquema, RLS, RPC
  tests/            pruebas de la base con PGlite
loadtests/          k6: navegación (50 usuarias) y pedidos simultáneos
docs/               modelo de datos, imágenes y migración a Cloudflare R2
```

## Cómo se compra

1. La clienta agrega piezas (talla y color) a su bolsa; se guarda en su celular.
2. En la bolsa se revisan stock y precio vigentes.
3. Al enviar el pedido, la función `create_order_with_items` valida todo **en el servidor**, aparta el stock y devuelve el total real.
4. Se abre WhatsApp con el resumen y el folio. Verenice confirma o cancela desde el panel (cancelar devuelve el stock).

## Panel (`/admin`)

- **Productos:** filtros, búsqueda, ocultar/mostrar, fotos con compresión automática, tallas/colores/stock.
- **Pedidos:** por estado, confirmar, cancelar con devolución de stock, escribir a la clienta por WhatsApp.
- **Reportes:** ventas del mes por producto, categoría y temporada; exportar PDF.
- **Sección Navidad:** interruptor en la barra superior.

Acceso solo para usuarios con rol `admin` en `user_roles`. La seguridad real está en las políticas RLS y en las funciones del servidor; el front solo oculta lo que no corresponde.

## Rendimiento

- Bundle inicial de la tienda: ~113 KB gzip. Admin, jsPDF y el cliente de auth se descargan aparte.
- Catálogo paginado (24), solo columnas de tarjeta, índices parciales.
- Fotos comprimidas en el navegador (~180 KB + miniatura ~45 KB) y cacheadas un año. Ver `docs/imagenes.md`.
- Pensado para **50 usuarias simultáneas** con margen amplio; ver `loadtests/README.md`.

## Seguridad

- Pedidos solo por RPC (`SECURITY DEFINER`) con validaciones, límites de pedidos pendientes y bloqueo de stock.
- Cambios de estado solo con `set_order_status` (admin).
- RLS en todas las tablas; bucket de imágenes limitado a WebP/JPEG ≤ 1 MB.
- CSP, HSTS y demás cabeceras en `vercel.json`; `npm run build` las copia a `dist/_headers` para Cloudflare.
- La clave de Supabase en el front es la **publicable**; nunca uses la `service_role` en este repo.

## Despliegue

Las migraciones nuevas deben aplicarse en Supabase **antes** de desplegar el front.

Cada push a `main` se publica en Cloudflare (Workers Builds): compila con `npm run build` y publica con `npx wrangler deploy`. Las variables `VITE_*` van en *Settings → Build → Build variables* y se incrustan al compilar, así que un cambio requiere volver a desplegar. `npm run deploy:check` revisa la configuración sin publicar.

La lista de pasos manuales está en el documento de pendientes que acompaña la reestructuración.

Más documentación: [modelo de datos](docs/database-erd.md) · [imágenes y Cloudflare R2](docs/imagenes.md) · [pruebas de carga](loadtests/README.md).
