import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";

const AdminLogin = () => {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = "Admin — V' Boutique";
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="w-full max-w-md bg-card border border-border p-8 shadow-elegant text-center">
        <div className="flex justify-center mb-6">
          <Logo />
        </div>
        <h1 className="font-serif text-3xl text-primary mb-2">Acceso Admin</h1>
        <p className="text-sm text-muted-foreground mb-6">
          Acceso temporal sin validación para revisar el módulo administrativo.
        </p>
        <Button
          type="button"
          onClick={() => navigate("/admin")}
          className="w-full bg-primary text-primary-foreground uppercase tracking-widest text-xs"
        >
          Entrar al panel
        </Button>
      </div>
    </div>
  );
};

export default AdminLogin;
