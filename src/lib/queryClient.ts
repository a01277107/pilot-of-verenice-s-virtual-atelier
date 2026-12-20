import { QueryClient } from "@tanstack/react-query";

/**
 * Caché de datos compartida por toda la app.
 *
 * El catálogo cambia pocas veces al día, así que cada visitante reutiliza lo que
 * ya descargó durante 2 minutos (navegar entre colecciones, volver atrás o abrir
 * un producto no vuelve a pedir lo mismo a Supabase). Esto es lo que mantiene
 * bajo el número de peticiones cuando hay muchos visitantes a la vez.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 2 * 60_000,
      gcTime: 30 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});
