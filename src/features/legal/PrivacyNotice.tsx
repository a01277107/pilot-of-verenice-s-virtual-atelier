import { X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { SITE } from "@/config/site";
import { cx } from "@/lib/cx";
import { Button } from "@/ui/Button";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-6">
      <h3 className="font-sans text-[0.9375rem] font-semibold text-ink-900">{title}</h3>
      <div className="mt-2 space-y-2">{children}</div>
    </section>
  );
}

/** Texto del aviso de privacidad integral. */
export function PrivacyNoticeText() {
  const { responsible, domicile, updatedAt } = SITE.privacy;
  return (
    <div className="text-sm leading-relaxed text-ink-700">
      <p>
        En cumplimiento de la Ley Federal de Protección de Datos Personales en Posesión de los Particulares y demás
        disposiciones aplicables, se pone a su disposición el presente Aviso de Privacidad.
      </p>

      <Section title="1. Identidad y domicilio del responsable">
        <p>
          {responsible}, propietaria del comercio denominado «{SITE.name} {SITE.tagline}» (en lo sucesivo, «el
          Responsable»), es responsable del tratamiento de los datos personales que usted proporcione a través de este
          sitio
          {domicile ? <>, y señala como domicilio para oír y recibir notificaciones el ubicado en {domicile}</> : null}.
        </p>
      </Section>

      <Section title="2. Datos personales que se recaban">
        <p>
          Para atender su pedido se recaban únicamente los siguientes datos de identificación y contacto: nombre
          completo, dirección de entrega y, en su caso, las indicaciones que usted agregue de manera voluntaria en el
          campo de notas. El formulario no solicita su número telefónico; el Responsable lo conocerá cuando usted envíe
          el mensaje de su pedido desde su propia cuenta de WhatsApp.
        </p>
        <p>
          No se recaban datos personales sensibles, ni datos financieros o patrimoniales: en este sitio no se realizan
          cobros ni se solicitan datos de tarjetas o cuentas bancarias.
        </p>
      </Section>

      <Section title="3. Finalidad del tratamiento">
        <p>
          Los datos personales proporcionados se utilizan única y exclusivamente para las siguientes finalidades,
          necesarias para la relación que usted solicita:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Registrar y preparar su pedido, incluida la reserva de las piezas elegidas.</li>
          <li>Comunicarse con usted por WhatsApp para confirmar el pedido y acordar el pago y la entrega.</li>
          <li>Realizar la entrega del pedido en el domicilio que usted indique.</li>
        </ul>
        <p>
          Sus datos no se utilizarán para fines publicitarios, de mercadotecnia o prospección comercial, ni para
          elaborar perfiles, y no serán vendidos, cedidos ni comercializados.
        </p>
      </Section>

      <Section title="4. Transferencias y encargados">
        <p>
          El Responsable no transfiere sus datos personales a terceros, salvo en los casos previstos por la ley o
          cuando lo requiera una autoridad competente.
        </p>
        <p>
          Para operar este sitio, sus datos se almacenan en servicios de alojamiento y bases de datos contratados por el
          Responsable, que actúan como encargados y solo pueden tratarlos por cuenta y conforme a las instrucciones de
          este. El mensaje de confirmación se envía desde su propia cuenta de WhatsApp, por lo que dicho envío se rige
          además por las condiciones y políticas de privacidad de ese servicio.
        </p>
      </Section>

      <Section title="5. Conservación">
        <p>
          Los datos se conservarán únicamente durante el tiempo necesario para cumplir las finalidades descritas y las
          obligaciones legales aplicables. Concluido dicho plazo, serán cancelados y suprimidos de forma segura.
        </p>
      </Section>

      <Section title="6. Derechos ARCO y revocación del consentimiento">
        <p>
          Usted tiene derecho a acceder a sus datos personales, rectificarlos cuando sean inexactos o incompletos,
          cancelarlos y oponerse a su tratamiento (derechos ARCO), así como a revocar el consentimiento otorgado y a
          limitar el uso o divulgación de sus datos.
        </p>
        <p>
          Para ejercer cualquiera de estos derechos, envíe su solicitud por WhatsApp al número{" "}
          <span className="tabular whitespace-nowrap">{SITE.whatsappDisplay}</span>, indicando: (i) su nombre y un medio
          para comunicarle la respuesta; (ii) un documento que acredite su identidad o, en su caso, la de su
          representante legal; (iii) la descripción clara de los datos y del derecho que desea ejercer, y (iv) cualquier
          elemento que facilite la localización de sus datos.
        </p>
        <p>
          El Responsable le comunicará la determinación adoptada en un plazo máximo de veinte días hábiles contados a
          partir de la recepción de la solicitud y, de resultar procedente, la hará efectiva dentro de los quince días
          hábiles siguientes.
        </p>
      </Section>

      <Section title="7. Medidas de seguridad">
        <p>
          El Responsable aplica medidas de seguridad administrativas, técnicas y físicas para proteger sus datos contra
          daño, pérdida, alteración, destrucción o uso, acceso o tratamiento no autorizado. El acceso a los pedidos está
          restringido a la persona encargada de atenderlos.
        </p>
      </Section>

      <Section title="8. Cookies y almacenamiento local">
        <p>
          Este sitio no utiliza cookies ni tecnologías de rastreo con fines publicitarios o de análisis. Las piezas que
          agrega a su bolsa se guardan únicamente en el almacenamiento local de su propio dispositivo y no se envían
          hasta que usted confirma su pedido.
        </p>
      </Section>

      <Section title="9. Cambios al aviso de privacidad">
        <p>
          Cualquier modificación a este aviso se publicará en este mismo sitio, indicando la fecha de su última
          actualización.
        </p>
      </Section>

      <Section title="10. Consentimiento">
        <p>
          Al enviar su pedido, usted reconoce haber leído el presente Aviso de Privacidad y otorga su consentimiento
          para el tratamiento de sus datos personales conforme a lo aquí establecido. Si considera que su derecho a la
          protección de datos personales ha sido vulnerado, puede acudir ante la autoridad competente en la materia.
        </p>
      </Section>

      <p className="mt-6 text-xs text-ink-500">Última actualización: {updatedAt}.</p>
    </div>
  );
}

/** Aviso de privacidad en un diálogo nativo (foco, Escape y fondo incluidos). */
export function PrivacyDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="aviso-privacidad"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto max-h-[min(44rem,calc(100dvh-2rem))] text-left w-[min(40rem,calc(100%-2rem))] overflow-hidden rounded-xl bg-bone-50 p-0 text-ink-900 backdrop:bg-ink-900/40 open:flex open:flex-col"
    >
      {open && (
        <>
          <header className="flex items-start justify-between gap-4 border-b border-line px-6 pt-5 pb-4">
            <div>
              <p className="kicker">{SITE.name}</p>
              <h2 id="aviso-privacidad" className="mt-1 text-2xl text-wine-700">
                Aviso de privacidad
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar aviso de privacidad"
              className="-mr-2 grid size-10 shrink-0 place-items-center rounded-lg text-ink-500 hover:bg-bone-200"
            >
              <X className="size-5" />
            </button>
          </header>
          <div className="overflow-y-auto overscroll-contain px-6 pb-6">
            <PrivacyNoticeText />
          </div>
          <footer className="border-t border-line px-6 py-4">
            <Button block onClick={onClose}>
              Entendido
            </Button>
          </footer>
        </>
      )}
    </dialog>
  );
}

/** Enlace que abre el aviso de privacidad en un modal. */
export function PrivacyLink({ children = "Aviso de privacidad", className }: { children?: ReactNode; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={cx("underline underline-offset-4", className)}>
        {children}
      </button>
      {/* Fuera del texto que lo contiene: un <dialog> no puede ir dentro de un <p>. */}
      {createPortal(<PrivacyDialog open={open} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}
