import { Link } from "react-router-dom";
import { Logo } from "./Logo";
import { Instagram, Mail } from "lucide-react";

export const Footer = () => (
  <footer className="mt-24 border-t border-border bg-secondary/40">
    <div className="container py-12 grid gap-10 md:grid-cols-3">
      <div>
        <Logo size="sm" />
        <p className="mt-4 text-sm text-muted-foreground max-w-xs leading-relaxed">
          "20 años seleccionando lo mejor de cada temporada para ti. Encuentra las prendas ideales para darle un nuevo
          aire a tu clóset con el toque personal de Verenice."
        </p>
      </div>

      <div>
        <h4 className="font-serif text-lg text-primary mb-3">Colecciones</h4>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li>
            <Link to="/primavera-verano" className="hover:text-primary transition-smooth">
              Primavera / Verano
            </Link>
          </li>
          <li>
            <Link to="/otono-invierno" className="hover:text-primary transition-smooth">
              Otoño / Invierno
            </Link>
          </li>
          <li>
            <Link to="/navidad" className="hover:text-primary transition-smooth">
              Edición Navideña
            </Link>
          </li>
          <li>
            <Link to="/joyeria" className="hover:text-primary transition-smooth">
              Joyería de Lujo
            </Link>
          </li>
        </ul>
      </div>

      <div>
        <h4 className="font-serif text-lg text-primary mb-3">Contacto</h4>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li className="flex items-center gap-2">
            <Instagram className="h-4 w-4" /> @vboutique
          </li>
          <li className="flex items-center gap-2">
            <Mail className="h-4 w-4" /> hola@vboutique.com
          </li>
        </ul>
      </div>
    </div>
    <div className="border-t border-border py-5 text-center text-xs text-muted-foreground">
      © {new Date().getFullYear()} V' Boutique by Verenice. Todos los derechos reservados.
    </div>
  </footer>
);
