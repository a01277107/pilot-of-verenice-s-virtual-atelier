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

Dependencias de ejecución: 12. Sin librerías de componentes; los controles son elementos nativos accesibles (`src/ui`).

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
| `npm run deploy:check` | Compila y revisa la configuración de Cloudflare sin publicar |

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
    legal/          aviso de privacidad
    settings/       ajustes globales (Navidad, temporada principal y portada)
    admin/          login, inicio, productos, pedidos, reportes
supabase/
  migrations/       esquema, RLS, RPC
  tests/            pruebas de la base con PGlite
cloudflare/         Worker mínimo: 404 para archivos de versiones anteriores
loadtests/          k6: navegación (50 usuarias) y pedidos simultáneos
docs/               modelo de datos, imágenes y migración a Cloudflare R2
```

## Cómo se compra

1. La clienta agrega piezas (talla y color) a su bolsa, desde la ficha o con el botón «+» del listado; se guarda en su celular.
2. En la bolsa se revisan stock y precio vigentes.
3. Escribe nombre, dirección y notas opcionales. No se pide teléfono: el pedido llega desde su propio WhatsApp.
4. Al enviar el pedido, la función `create_order_with_items` valida todo **en el servidor**, aparta el stock y devuelve el total real.
5. Se abre WhatsApp con el resumen y el folio. Verenice confirma o cancela desde el panel (cancelar devuelve el stock).

> El stock se aparta en el paso 4, antes de que la clienta mande el mensaje. Si nunca llega, hay que cancelar el pedido en el panel para liberar las piezas.

## Panel (`/admin`)

- **Inicio:** temporada principal y portada de cada una (título, texto y foto), con vista previa de celular.
- **Productos:** filtros, búsqueda, ocultar/mostrar, fotos con compresión automática, tallas/colores/stock.
- **Carga por lote:** «Descargar plantilla» y «Cargar desde Excel» (.xlsx o .csv, hasta 500 filas, una por talla y color; el `codigo` agrupa el producto). Vista previa con errores por fila; la función `import_products` vuelve a validar todo y guarda el lote completo o nada. Los productos llegan ocultos hasta que tengan foto y los códigos que ya existen se saltan.
- **Pedidos:** por estado, confirmar, cancelar con devolución de stock. La conversación se encuentra en WhatsApp por el folio.
- **Reportes:** ventas del mes por producto, categoría y temporada; exportar PDF.
- **Sección Navidad:** interruptor en la barra superior. Muestra la colección y, con la temporada en «Automática», viste la tienda de Navidad. **Viene activada en la base inicial.**

Una pieza marcada como navideña aparece en Navidad y también en su temporada y tipo.

Acceso solo para usuarios con rol `admin` en `user_roles`. La seguridad real está en las políticas RLS y en las funciones del servidor; el front solo oculta lo que no corresponde.

## Rendimiento

- Bundle inicial de la tienda: ~117 KB gzip de JavaScript. Admin, jsPDF, el cliente de auth y las librerías de Excel se descargan aparte.
- Catálogo paginado (24), solo columnas de tarjeta, índices parciales.
- Fotos comprimidas en el navegador (~180 KB + miniatura ~45 KB) y cacheadas un año. Ver `docs/imagenes.md`.
- Pensado para **50 usuarias simultáneas** con margen amplio; ver `loadtests/README.md`.

## Seguridad

- Pedidos solo por RPC (`SECURITY DEFINER`) con validaciones, máximo 3 pedidos pendientes en 24 h por nombre y dirección, y bloqueo de stock.
- Cambios de estado solo con `set_order_status` (admin).
- RLS en todas las tablas; bucket de imágenes limitado a WebP/JPEG ≤ 1 MB.
- CSP, HSTS y demás cabeceras en `vercel.json`; `npm run build` las copia a `dist/_headers` para Cloudflare.
- La clave de Supabase en el front es la **publicable**; nunca uses la `service_role` en este repo.

## Despliegue

Cada push a `main` se publica en Cloudflare una vez conectado el repositorio (Workers Builds).

**1. Migraciones, siempre antes que el front.** Revisa que `Target` sea el proyecto correcto:

```bash
npx supabase migration list --remote        # qué falta aplicar
npx supabase db push --remote --dry-run     # simula
npx supabase db push --remote               # aplica
```

No edites una migración ya aplicada: crea una nueva.

**2. Configuración en Cloudflare** (*Workers & Pages → Create application → GitHub*):

| Campo | Valor |
| --- | --- |
| Nombre | `v-boutique` (igual que en `wrangler.jsonc`) |
| Rama | `main` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |

**3. Variables de build** (*Settings → Build → Build variables and secrets*):

| Variable | Valor |
| --- | --- |
| `VITE_SUPABASE_URL` | URL del proyecto de Supabase |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Clave publicable, nunca la `service_role` |
| `VITE_SITE_URL` | Dirección pública sin `/` final; se usa en la vista previa de WhatsApp |

Se incrustan al compilar: si cambias una, vuelve a desplegar.

**4. Dominio propio:** agrégalo en *Settings → Domains & Routes* del Worker y actualiza `VITE_SITE_URL`.

### Plan gratuito de Supabase

Las fotos de productos consumen la transferencia mensual del plan. Revisa *Usage* durante las campañas; cuando se acerque al límite, sigue la mudanza a R2 en `docs/imagenes.md`.

Más documentación: [modelo de datos](docs/database-erd.md) · [imágenes y Cloudflare R2](docs/imagenes.md) · [pruebas de carga](loadtests/README.md).
