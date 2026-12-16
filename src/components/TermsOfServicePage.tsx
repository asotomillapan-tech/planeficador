import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileCheck2 } from 'lucide-react';
import { applyPageSeo } from '../utils/seo';

export const TermsOfServicePage: React.FC = () => {
  useEffect(() => {
    applyPageSeo({
      title: 'Términos de Uso — PlanEFIcador (BETA)',
      description:
        'Condiciones de uso, propiedad docente, tratamiento responsable de fichas físicas y menores, planes mensuales Beta, packs de 3 meses y portabilidad de datos.',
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
            <div className="w-11 h-11 rounded-2xl bg-[#E8EE63] flex items-center justify-center shrink-0">
              <FileCheck2 className="w-5 h-5 text-[#111214]" />
            </div>
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                Términos de Uso (BETA)
              </h1>
              <p className="text-xs text-[#6B7280]">Última actualización: diciembre 2026</p>
            </div>
          </div>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-base">1. Objeto del servicio y fase Beta</h2>
            <p className="text-sm text-[#374151] leading-relaxed">
              PlanEFIcador (actualmente en fase <strong>BETA</strong>) es una plataforma web para docentes, estudiantes de pedagogía y entrenadores de Educación Física y Deporte orientada a planificaciones MINEDUC, rúbricas analíticas, portafolio MBE, cartas Gantt anuales y gestión de cursos o planteles deportivos.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-base">2. Cuentas, roles y acceso</h2>
            <p className="text-sm text-[#374151] leading-relaxed">
              Puedes crear una cuenta como docente, estudiante en práctica o entrenador. Cada usuario es responsable de resguardar su contraseña y de la veracidad de la información que ingresa en su espacio de trabajo.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-base">3. Responsabilidad sobre datos de estudiantes, menores y fichas físicas</h2>
            <p className="text-sm text-[#374151] leading-relaxed">
              Al ingresar nóminas, calificaciones, pruebas físicas o antecedentes de salud (peso, talla, IMC, lesiones o alergias) de estudiantes o clientes, el usuario titular actúa como responsable del tratamiento frente a su establecimiento, apoderados o clientes y se compromete a recabar las autorizaciones necesarias conforme a la normativa chilena de protección de datos personales (Ley 19.628 y sus modificaciones de la Ley 21.719). Los Portales Privados de Progreso son de solo lectura y nunca incluyen antecedentes médicos ni de cobros.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-base">4. Propiedad del contenido docente</h2>
            <p className="text-sm text-[#374151] leading-relaxed">
              Todas las planificaciones, unidades anuales, rúbricas y registros que crees siguen siendo de tu propiedad. Cuando marcas explícitamente una planificación como pública o la publicas en el feed comunitario, autorizas que otros docentes la visualicen, descarguen en PDF y clonen como referencia pedagógica con tu atribución de autoría.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-base">5. Planes Gratis, Plus, Entrenador y Pro (Mensual Beta y Pack 3 meses)</h2>
            <p className="text-sm text-[#374151] leading-relaxed">
              Los planes de pago (<strong>Plus</strong>, <strong>Entrenador</strong> y <strong>Pro</strong>) se ofrecen con cobro <strong>mensual con descuento Beta</strong> o mediante <strong>Pack especial de 3 meses</strong> a través de Mercado Pago, transferencia bancaria verificada o códigos promocionales temporales. Puedes cancelar la renovación automática en cualquier momento desde la sección Planes y conservarás el acceso hasta el término del período ya pagado. El programa de referidos otorga 1 mes adicional de Plan Plus cada vez que 3 colegas invitados se registran y guardan su primera planificación.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display font-bold text-base">6. Portabilidad y eliminación voluntaria de cuenta</h2>
            <p className="text-sm text-[#374151] leading-relaxed">
              Puedes descargar una copia completa de tus datos en formato JSON o eliminar permanentemente tu cuenta y todos los registros almacenados en la nube en cualquier momento desde <strong>Mi Perfil → Privacidad y control de tus datos</strong> confirmando tu contraseña actual. La eliminación es irreversible y borra planificaciones, cursos, fichas, unidades anuales, salas colaborativas, portales privados y publicaciones asociadas.
            </p>
          </section>

          <div className="pt-4 border-t border-[#E8EAF0] flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B7280]">
            <span>PlanEFIcador (BETA) · Educación Física y Deporte Chile</span>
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
