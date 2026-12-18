import { usePageMeta } from "@/lib/usePageMeta";
import { ButtonLink, TextLink } from "@/ui/Button";

export default function NotFoundPage() {
  usePageMeta("Página no encontrada");
  return (
    <div className="container py-24 text-center md:py-32">
      <p className="kicker">Error 404</p>
      <h1 className="mt-4 text-[2.5rem] text-wine-700 md:text-6xl">
        Esta página <em className="text-ink-900">no existe</em>
      </h1>
      <p className="mt-4 text-ink-500">Puede que el enlace esté incompleto o que la pieza ya no esté en la tienda.</p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
        <ButtonLink to="/novedades">Ver lo nuevo</ButtonLink>
        <TextLink to="/">Ir al inicio</TextLink>
      </div>
    </div>
  );
}
