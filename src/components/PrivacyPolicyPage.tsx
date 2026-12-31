import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { TERMS_ROUTE } from '../utils/routingAndOnboarding';
import { applyPageSeo } from '../utils/seo';
import { BrandLogo } from './BrandLogo';

interface PrivacyPolicyPageProps {
  onEnterApp: () => void;
}

const SECTIONS = [
  {
    num: '01',
    title: 'Sincronización en la nube y modo offline en cancha',
    text: 'Tu cuenta, foto de perfil, marca institucional, planificaciones, planificación anual, cursos/planteles, asistencia, notas, calendario, salas colaborativas y feed público se sincronizan de forma segura en la nube. Además se conserva una copia local para trabajar sin señal en cancha o gimnasio y sincronizar automáticamente al reconectar.',
  },
  {
    num: '02',
    title: 'Consentimiento, Códigos Personales y Ficha de Salud (Ley 19.628 / 21.719)',
    text: 'Los datos de salud (peso, talla, IMC, lesiones, alergias y contacto de emergencia) requieren confirmación de consentimiento expreso del apoderado o titular, no se almacenan en el caché local del navegador (protegiendo computadores compartidos) y pueden borrarse individualmente o anonimizarse al cerrar el año. Además, cada integrante recibe un Código Personal (EF-XXXX / CL-XXXX) para listas públicas sin nombres ni RUT.',
  },
  {
    num: '03',
    title: 'Portales Privados de Progreso (/progreso/) con PIN y vigencia corta',
    text: 'Los Portales Privados de Progreso usan enlaces aleatorios de solo lectura bloqueados contra buscadores (noindex), vigencia configurable (30 días por defecto), PIN numérico opcional cifrado en servidor y seudonimización por Código Personal activada por defecto en contexto escolar. Nunca exponen datos médicos, RUT, observaciones internas ni pagos.',
  },
  {
    num: '04',
    title: 'Uso autorizado del Asistente Pedagógico IA',
    text: 'La revisión, sugerencias, corrección y asistencia inteligente solo se ejecutan cuando activas la autorización explícita en el Planificador. Únicamente se procesa el contenido pedagógico de la planificación activa, nunca listas de estudiantes ni fichas de salud.',
  },
  {
    num: '05',
    title: 'Suscripciones mensuales Beta y Packs de 3 meses',
    text: 'Los pagos mensuales o packs especiales de 3 meses (Plus, Entrenador o Pro) mediante tarjeta o débito se procesan en plataformas certificadas como Mercado Pago, o por transferencia bancaria verificada. PlanEFIcador nunca almacena números de tarjeta ni códigos de seguridad.',
  },
  {
    num: '06',
    title: 'Portabilidad (descarga JSON) y derecho de eliminación total',
    text: 'En cualquier momento puedes descargar una copia completa y portable de tus datos en formato JSON desde Mi Perfil, exportar tus documentos a PDF o Excel, revocar portales compartidos o eliminar permanentemente tu cuenta y toda la información asociada en la nube.',
  },
];

export const PrivacyPolicyPage: React.FC<PrivacyPolicyPageProps> = ({ onEnterApp }) => {
  useEffect(() => {
    applyPageSeo({
      title: 'Política de Privacidad — PlanEFIcador (BETA)',
      description:
        'Cómo protegemos tus planificaciones, fichas físicas/médicas, datos de estudiantes y portales privados de progreso en PlanEFIcador Chile.',
      canonicalPath: '/privacidad',
    });
  }, []);

  return (
    <div className="min-h-screen bg-white text-[#0F0F0F]">
      <header className="sticky top-0 z-30 border-b border-black/[0.06] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1040px] items-center justify-between gap-4 px-4 sm:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 text-sm font-medium text-[#525252] hover:text-[#0F0F0F] transition-colors"
          >
            <BrandLogo size="sm" />
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Volver al inicio</span>
          </Link>

          <button
            type="button"
            onClick={onEnterApp}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#0F0F0F] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2E2E2E]"
          >
            <span>Entrar a la app</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1040px] px-4 sm:px-8 py-8 sm:py-12 space-y-8">
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="rounded-[32px] bg-[#C7FF2E] p-7 sm:p-10 text-[#0F0F0F]"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[#2E2E2E]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Transparencia, privacidad y cuidado de datos sensibles · BETA</span>
          </div>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0F0F0F]">
            Política de Privacidad
          </h1>
          <p className="mt-2 max-w-2xl text-sm sm:text-base text-[#2E2E2E]">
            Compromiso claro sobre cómo PlanEFIcador resguarda tus planificaciones, datos escolares,
            fichas físicas/médicas de clientes o estudiantes y portales privados de progreso.
          </p>
        </motion.section>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {SECTIONS.map((sec, idx) => (
            <motion.article
              key={sec.num}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-3xl bg-[#F4F4F4] p-6"
            >
              <span className="font-mono text-xs font-semibold text-[#808080]">{sec.num}</span>
              <h2 className="mt-1.5 font-display text-lg font-bold text-[#0F0F0F]">
                {sec.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#525252]">{sec.text}</p>
            </motion.article>
          ))}
        </div>

        <footer className="border-t border-[#E5E5E5] pt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-[#808080]">
          <span>PlanEFIcador (BETA) · Chile · Última actualización: diciembre 2026</span>
          <div className="flex items-center gap-4">
            <Link to={TERMS_ROUTE} className="font-medium text-[#0F0F0F] hover:underline">
              Términos de uso
            </Link>
            <Link to="/" className="font-medium text-[#0F0F0F] hover:underline">
              Ir a la página principal
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
};
