import { QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import { Toaster } from "sonner";
import { COLLECTIONS, LATEST } from "@/config/navigation";
import { CartProvider } from "@/features/cart/CartProvider";
import { queryClient } from "@/lib/queryClient";
import { PageFallback, SiteLayout } from "@/layout/SiteLayout";

// Cada pantalla se descarga solo cuando se visita.
const HomePage = lazy(() => import("@/features/catalog/pages/HomePage"));
const CollectionPage = lazy(() => import("@/features/catalog/pages/CollectionPage"));
const JewelryPage = lazy(() => import("@/features/catalog/pages/JewelryPage"));
const ProductPage = lazy(() => import("@/features/catalog/pages/ProductPage"));
const CartPage = lazy(() => import("@/features/cart/CartPage"));
const CheckoutPage = lazy(() => import("@/features/checkout/CheckoutPage"));
const OrderSentPage = lazy(() => import("@/features/checkout/OrderSentPage"));
const NotFoundPage = lazy(() => import("./NotFoundPage"));

const LoginPage = lazy(() => import("@/features/admin/LoginPage"));
const ProductsPage = lazy(() => import("@/features/admin/products/ProductsPage"));
const ProductFormPage = lazy(() => import("@/features/admin/products/ProductFormPage"));
const OrdersPage = lazy(() => import("@/features/admin/orders/OrdersPage"));
const ReportsPage = lazy(() => import("@/features/admin/reports/ReportsPage"));
const HomeSettingsPage = lazy(() => import("@/features/admin/home/HomeSettingsPage"));
const AdminArea = lazy(() => import("@/features/admin/AdminArea"));

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <CartProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<SiteLayout />}>
              <Route index element={<HomePage />} />
              <Route path={LATEST.path} element={<CollectionPage collection={LATEST} />} />
              {COLLECTIONS.map((c) => (
                <Route key={c.path} path={c.path} element={<CollectionPage key={c.path} collection={c} />} />
              ))}
              <Route path="/joyeria" element={<JewelryPage />} />
              <Route path="/producto/:id" element={<ProductPage />} />
              <Route path="/carrito" element={<CartPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/pedido-enviado" element={<OrderSentPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            <Route
              path="/admin/login"
              element={
                <Suspense fallback={<PageFallback />}>
                  <LoginPage />
                </Suspense>
              }
            />
            <Route
              element={
                <Suspense fallback={<PageFallback />}>
                  <AdminArea />
                </Suspense>
              }
            >
              <Route path="/admin" element={<ProductsPage />} />
              <Route path="/admin/nuevo" element={<ProductFormPage />} />
              <Route path="/admin/editar/:id" element={<ProductFormPage />} />
              <Route path="/admin/pedidos" element={<OrdersPage />} />
              <Route path="/admin/reportes" element={<ReportsPage />} />
              <Route path="/admin/inicio" element={<HomeSettingsPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </CartProvider>
      <Toaster
        position="top-center"
        toastOptions={{
          classNames: {
            toast: "!rounded-xl !border-line !bg-bone-50 !font-sans !text-ink-900",
            description: "!text-ink-500",
            actionButton: "!bg-wine-700 !text-bone-50",
          },
        }}
      />
    </QueryClientProvider>
  );
}
