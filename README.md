# V' Boutique by Verenice

Tienda en linea para colecciones de temporada y joyeria, con flujo de compra por carrito + checkout y confirmacion por WhatsApp.

## Tabla de contenidos

- [Descripcion general](#descripcion-general)
- [Stack tecnologico](#stack-tecnologico)
- [Funcionalidades principales](#funcionalidades-principales)
- [Arquitectura de la app](#arquitectura-de-la-app)
- [Modelo de datos (Supabase)](#modelo-de-datos-supabase)
- [Requisitos previos](#requisitos-previos)
- [Instalacion y ejecucion local](#instalacion-y-ejecucion-local)
- [Variables de entorno](#variables-de-entorno)
- [Scripts disponibles](#scripts-disponibles)
- [Rutas principales](#rutas-principales)
- [Flujo de compra](#flujo-de-compra)
- [Panel de administracion](#panel-de-administracion)
- [Seguridad y buenas practicas](#seguridad-y-buenas-practicas)
- [Pruebas y calidad](#pruebas-y-calidad)
- [Build y despliegue](#build-y-despliegue)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Roadmap recomendado](#roadmap-recomendado)

## Descripcion general

V' Boutique es una aplicacion ecommerce enfocada en:

- Catalogo por temporadas (primavera/verano, otono/invierno, navidad).
- Catalogo de joyeria con flujo de solicitud privada.
- Carrito de compras persistente en navegador.
- Checkout con validacion de stock en backend y creacion de pedido en Supabase.
- Confirmacion comercial por WhatsApp hacia la duena de la tienda.
- Panel admin protegido por rol para productos, pedidos y reportes.

## Stack tecnologico

- Frontend: React 18 + TypeScript + Vite.
- UI: Tailwind CSS + shadcn/ui + Radix UI.
- Estado de datos remotos: TanStack Query.
- Enrutamiento: React Router v6.
- Backend BaaS: Supabase (Auth, Postgres, Storage, RLS, RPC).
- Notificaciones: Sonner.
- Reportes PDF: jsPDF + jspdf-autotable.
- Testing: Vitest + Testing Library.
- Linting: ESLint 9 + typescript-eslint.

## Funcionalidades principales

- Exploracion de colecciones por temporada.
- Vista detalle de producto con seleccion de talla/color y control de stock.
- Carrito con calculo de subtotal/total y persistencia en localStorage.
- Checkout con datos del cliente y envio de items al RPC `create_order_with_items`.
- Enlace automatico a WhatsApp con resumen del pedido.
- Joyeria sin compra directa (solicitud de exhibicion privada por WhatsApp).
- Admin:
	- Alta/edicion/baja logica de productos.
	- Gestion de variantes (talla, color, stock).
	- Carga de imagenes a bucket de Supabase Storage.
	- Consulta de pedidos.
	- Reportes mensuales y exportacion a PDF.

## Arquitectura de la app

La aplicacion usa una arquitectura SPA con separacion por capas:

- `src/pages`: pantallas por ruta.
- `src/components`: layout y componentes reutilizables UI.
- `src/contexts`: estado global de carrito.
- `src/integrations/supabase`: cliente tipado de Supabase.
- `src/types`: contratos de dominio (producto, variantes, carrito, etc.).

### Carga diferida (lazy loading)

Las rutas principales estan cargadas con `React.lazy` + `Suspense` para reducir el peso inicial del bundle.

## Modelo de datos (Supabase)

Entidades clave:

- `products`: informacion principal del producto.
- `product_variants`: inventario por talla/color.
- `orders`: cabecera del pedido.
- `order_items`: lineas del pedido con snapshot comercial.
- `user_roles`: roles de usuario (`admin`, etc.).
- `site_settings`: configuraciones globales de negocio.

Documento ERD:

- Ver `docs/database-erd.md`.

Notas importantes:

- El flujo de compra utiliza una funcion RPC (`create_order_with_items`) para validar stock y calcular total en backend.
- La escritura directa de pedidos debe mantenerse restringida para no saltar validaciones de negocio.

## Requisitos previos

- Node.js 18+ (recomendado 20+).
- npm 9+.
- Proyecto Supabase con esquema/migraciones aplicadas.

## Instalacion y ejecucion local

1. Clonar el repositorio.
2. Instalar dependencias:

```bash
npm install
```

3. Configurar variables de entorno en `.env.local`.
4. Iniciar en modo desarrollo:

```bash
npm run dev
```

5. Abrir la URL que imprima Vite (por defecto `http://localhost:8080`).

## Variables de entorno

Crear `.env.local` en la raiz del proyecto:

```env
VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=TU_ANON_KEY
```

Variables usadas por el frontend:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

## Scripts disponibles

```bash
npm run dev         # entorno local
npm run build       # build de produccion
npm run build:dev   # build en modo development
npm run preview     # previsualiza build local
npm run lint        # ejecuta ESLint
npm run test        # ejecuta pruebas una vez
npm run test:watch  # pruebas en modo watch
```

## Rutas principales

Publicas:

- `/`
- `/primavera-verano`
- `/otono-invierno`
- `/navidad`
- `/joyeria`
- `/producto/:id`
- `/carrito`
- `/checkout`

Admin:

- `/admin/login`
- `/admin`
- `/admin/nuevo`
- `/admin/editar/:id`
- `/admin/pedidos`
- `/admin/reportes`

Las rutas admin estan protegidas por `ProtectedRoute`, validando sesion y rol `admin` contra la tabla `user_roles`.

## Flujo de compra

1. Usuario agrega variantes al carrito (talla/color/stock).
2. Completa checkout con nombre, telefono y direccion.
3. Frontend llama RPC `create_order_with_items` en Supabase.
4. Backend valida stock, crea pedido y descuenta inventario.
5. Frontend abre WhatsApp con resumen del pedido e ID generado.

## Panel de administracion

Permite:

- Crear y editar productos.
- Administrar variantes y stock.
- Subir imagenes al bucket `products`.
- Activar/ocultar productos segun necesidad comercial.
- Consultar pedidos.
- Descargar reportes PDF por mes.

## Seguridad y buenas practicas

- Autenticacion y autorizacion delegadas a Supabase Auth + RLS.
- Validacion de rol admin por tabla `user_roles`.
- Flujo de creacion de pedidos mediante RPC (logica transaccional en backend).
- Sesion admin persistida con refresh token automatico en cliente Supabase.
- Recomendacion: mantener politicas RLS estrictas en `products`, `product_variants`, `orders`, `order_items`, `site_settings` y `storage.objects`.

## Pruebas y calidad

Validaciones recomendadas antes de desplegar:

```bash
npm run lint
npm run test
npm run build
```

Estado esperado:

- Sin errores de lint.
- Build de produccion exitosa.
- Pruebas pasando.

## Build y despliegue

1. Configurar variables de entorno en el proveedor (Vercel, Netlify, etc.).
2. Ejecutar build:

```bash
npm run build
```

3. Publicar carpeta `dist`.
4. Configurar fallback SPA para rutas (`/* -> /index.html`).
5. Verificar:
	 - Navegacion de rutas directas.
	 - Login admin y permisos.
	 - Flujo completo de checkout.
	 - Disponibilidad de imagenes en Storage.

## Estructura del proyecto

```text
src/
	components/        # layout, ui y guardas de rutas
	config/            # configuracion global (site, WhatsApp)
	contexts/          # estado global (carrito)
	hooks/             # hooks reutilizables
	integrations/      # cliente y tipos de Supabase
	pages/             # paginas publicas y admin
	test/              # setup y ejemplos de pruebas
	types/             # tipos de dominio ecommerce
docs/
	database-erd.md    # diagrama entidad-relacion
supabase/
	migrations/        # migraciones SQL
```

## Roadmap recomendado

- Mejorar particion de bundles grandes para reducir JS inicial.
- Agregar pruebas E2E para checkout y admin.
- Incorporar metadatos SEO por pagina (no solo global).
- Endurecer controles de validacion de inputs sensibles (telefono, direccion).
- Anadir monitoreo de errores en produccion.
