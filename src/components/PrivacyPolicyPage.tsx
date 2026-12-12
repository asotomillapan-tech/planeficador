import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { TERMS_ROUTE } from '../utils/routingAndOnboarding';

interface PrivacyPolicyPageProps {
  onEnterApp: () => void;
}

const SECTIONS = [
  {
    num: '01',
    title: 'Sincronización en la nube y modo offline en cancha',
    text: 'Tu cuenta, foto de perfil, plantilla institucional, planificaciones, planificación anual, cursos, notas, calendario, salas colaborativas, amistades y feed público se sincronizan de forma segura en la nube (Turso). Además se conserva una copia local para trabajar sin señal en cancha o gimnasio y sincronizar al reconectar.',
  },
  {
    num: '02',
    title: 'Uso autorizado de Google Gemini',
    text: 'La revisión, sugerencias, corrección y autocompletado con Google Gemini solo se ejecutan cuando activas la autorización explícita en el Planificador. Únicamente se envía el texto de la planificación activa para ese análisis.',
  },
  {
    num: '03',
    title: 'Planificaciones públicas y privacidad estudiantil',
    text: 'Tú decides qué planificaciones mostrar en tu perfil público (/u/), en el catálogo público (/catalogo) o en el feed comunitario. Tus listas de cursos, asistencia y calificaciones de estudiantes permanecen siempre privadas y accesibles solo desde tu cuenta.',
  },
  {
    num: '04',
    title: 'Suscripciones y pagos seguros',
    text: 'Los pagos mensuales o anuales con tarjeta o débito se procesan directamente en la plataforma certificada de Mercado Pago. PlanEFIcador nunca almacena ni tiene acceso a los números de tu tarjeta ni códigos de seguridad.',
  },
  {
    num: '05',
    title: 'Control total, exportación y auto-eliminación',
    text: 'Puedes exportar tus planificaciones, rúbricas, cartas Gantt y libros de curso a PDF o Excel en cualquier momento, cancelar la renovación automática o eliminar tu cuenta y todos tus datos de forma inmediata desde Mi Perfil.',
  },
];

export const PrivacyPolicyPage: React.FC<PrivacyPolicyPageProps> = ({ onEnterApp }) => {
  return (
    <div className="min-h-screen bg-white text-[#111214]">
      <header className="sticky top-0 z-30 border-b border-black/[0.05] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1040px] items-center justify-between gap-4 px-4 sm:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#525866] hover:text-[#111214] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Volver al inicio</span>
          </Link>

          <button
            type="button"
            onClick={onEnterApp}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#111214] px-5 py-2 text-xs font-semibold text-white hover:bg-[#26282E]"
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
          className="rounded-[32px] bg-[#E8EE63] p-7 sm:p-10"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-[#111214]/75">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Transparencia y cuidado de datos</span>
          </div>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111214]">
            Política de Privacidad
          </h1>
          <p className="mt-2 max-w-2xl text-sm sm:text-base text-[#111214]/80">
            Resumen claro sobre cómo PlanEFIcador maneja tus planificaciones, datos escolares y
            herramientas de inteligencia artificial.
          </p>
        </motion.section>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {SECTIONS.map((sec, idx) => (
            <motion.article
              key={sec.num}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-3xl bg-[#F6F7F9] p-6"
            >
              <span className="font-mono text-xs font-semibold text-[#8E929B]">{sec.num}</span>
              <h2 className="mt-1.5 font-display text-lg font-bold text-[#111214]">
                {sec.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#525866]">{sec.text}</p>
            </motion.article>
          ))}
        </div>

        <footer className="border-t border-[#ECEEF2] pt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B7280]">
          <span>PlanEFIcador · Última actualización: 2026</span>
          <div className="flex items-center gap-4">
            <Link to={TERMS_ROUTE} className="font-medium text-[#111214] hover:underline">
              Términos de uso
            </Link>
            <Link to="/" className="font-medium text-[#111214] hover:underline">
              Ir a la página principal
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
};
