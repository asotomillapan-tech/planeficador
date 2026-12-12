import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileCheck2 } from 'lucide-react';
import { applyPageSeo } from '../utils/seo';

export const TermsOfServicePage: React.FC = () => {
  useEffect(() => {
    applyPageSeo({
      title: 'Términos de Uso — PlanEFIcador',
      description:
        'Condiciones de uso, propiedad de planificaciones docentes, suscripciones mensuales/anuales y eliminación de cuentas en PlanEFIcador.',
      canonicalPath: '/terminos',
    });
  }, []);

  return (
    <div className="min-h-screen bg-[#FAFBFD] text-[#111214] py-10 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-bold text-[#6B7280] hover:text-[#111214]"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver a PlanEFIcador
        </Link>

        <div className="bg-white rounded-[28px] border border-[#E8EAF0] p-7 sm:p-10 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#E8EE63] flex items-center justify-center">
              <FileCheck2 className="w-5 h-5 text-[#111214]" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                Términos de Uso
              </h1>
              <p className="text-xs text-[#6B7280]">Última actualización: diciembre 2026</p>
            </div>
          </div>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-base">1. Objeto del servicio</h2>
            <p className="text-sm text-[#374151] leading-relaxed">
              PlanEFIcador es una plataforma web para docentes, estudiantes de pedagogía y entrenadores de Educación Física orientada a crear planificaciones de clases, rúbricas, cartas Gantt anuales y gestión de cursos o planteles deportivos.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-base">2. Cuentas y acceso</h2>
            <p className="text-sm text-[#374151] leading-relaxed">
              Las cuentas con correo institucional <strong>@ufromail.cl</strong> cuentan con registro directo en la plataforma. Cada usuario es responsable de mantener la confidencialidad de su contraseña.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-base">3. Propiedad del contenido docente</h2>
            <p className="text-sm text-[#374151] leading-relaxed">
              Todas las planificaciones, unidades anuales, rúbricas y registros que crees siguen siendo de tu propiedad. Cuando marcas explícitamente una planificación como pública o la publicas en el feed comunitario, autorizas que otros docentes la visualicen, descarguen en PDF y clonen como referencia pedagógica con tu atribución de autoría.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-base">4. Planes Plus, Pro y programa de referidos</h2>
            <p className="text-sm text-[#374151] leading-relaxed">
              Los planes pagos pueden contratarse en modalidad mensual o anual (con 2 meses gratis) mediante suscripción en Mercado Pago o transferencia bancaria verificada. Puedes cancelar la renovación automática en cualquier momento desde la sección Planes y conservarás el acceso hasta el cierre del ciclo ya pagado. El programa de referidos otorga 1 mes adicional de Plan Plus cada vez que 3 colegas invitados se registran y guardan su primera planificación.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-base">5. Eliminación voluntaria de cuenta</h2>
            <p className="text-sm text-[#374151] leading-relaxed">
              Puedes eliminar tu cuenta y todos tus datos almacenados en la nube en cualquier momento desde <strong>Mi Perfil → Zona de peligro</strong> confirmando tu contraseña actual. Esta acción es irreversible y borra tus planificaciones, cursos, unidades anuales, salas y publicaciones asociadas.
            </p>
          </section>

          <div className="pt-4 border-t border-[#E8EAF0] flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B7280]">
            <span>PlanEFIcador · Educación Física Chile</span>
            <div className="flex items-center gap-4">
              <Link to="/privacidad" className="font-bold text-[#111214] hover:underline">
                Política de Privacidad
              </Link>
              <Link to="/catalogo" className="font-bold text-[#111214] hover:underline">
                Catálogo Público
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
