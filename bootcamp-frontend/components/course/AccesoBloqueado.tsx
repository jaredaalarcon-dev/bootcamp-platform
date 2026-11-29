// src/components/course/AccesoBloqueado.tsx
// Se muestra en lugar del contenido cuando la cuenta aún no fue aprobada.
"use client";

import { useAuth } from "@/hooks/useAuth";
import { EstadoAcceso, whatsappSolicitarAcceso } from "@/hooks/useAccessApi";
import { SocialIcon } from "@/components/ui/SocialIcon";

/** Botón verde de WhatsApp con el mensaje listo (nombre, correo y curso). */
export function BotonSolicitarAcceso({ curso, className = "" }: { curso?: string | null; className?: string }) {
  const { getUser } = useAuth();
  // El nombre y el correo se agregan al hacer clic (vienen de la sesión guardada)
  const completar = (e: React.MouseEvent<HTMLAnchorElement>) => {
    const u = getUser();
    const nombre = [u?.firstName, u?.lastName].filter(Boolean).join(" ");
    e.currentTarget.href = whatsappSolicitarAcceso({ nombre, correo: u?.email, curso });
  };
  return (
    <a href={whatsappSolicitarAcceso({ curso })} onClick={completar} target="_blank" rel="noopener noreferrer"
      className={`keep-theme inline-flex items-center justify-center gap-2 rounded-lg bg-[#25D366] px-5 py-2.5 text-[#0d0d0d] hover:brightness-110 transition ${className}`}>
      <SocialIcon red="whatsapp" className="w-5 h-5" />
      Solicitar acceso por WhatsApp
    </a>
  );
}

export function AccesoBloqueado({ estado, curso }: { estado: EstadoAcceso; curso?: string | null }) {
  const bloqueado = estado === "bloqueado";
  return (
    <div className="bg-[#111827] border border-amber-500/30 rounded-2xl p-6 sm:p-8 text-center">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/10 text-amber-400">
        <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
      </span>
      <h2 className="text-white mt-4">{bloqueado ? "Tu acceso está suspendido" : "Contenido para alumnos aprobados"}</h2>
      <p className="text-gray-300 mt-2 max-w-xl mx-auto">
        {bloqueado
          ? "Escríbenos por WhatsApp para revisar tu cuenta y volver a activar tu acceso."
          : "Puedes explorar el temario y las reseñas. Para ver los videos, los materiales, los cuestionarios y obtener tu constancia, solicita tu acceso por WhatsApp. Te activamos con tu nombre y correo registrados."}
      </p>
      <BotonSolicitarAcceso curso={curso} className="mt-5 w-full sm:w-auto" />
      {!bloqueado && <p className="text-gray-400 mt-3">Cuando te aprobemos te llegará una notificación y todo se abrirá solo.</p>}
    </div>
  );
}

/** Franja superior en el panel del alumno mientras su cuenta no está aprobada. */
export function AvisoAccesoPendiente({ estado }: { estado: EstadoAcceso }) {
  if (estado === "aprobado") return null;
  return (
    <div className="aviso-acceso border-b border-amber-500/30 bg-amber-500/10 px-4 py-3 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-amber-200">
          {estado === "bloqueado"
            ? "Tu acceso al contenido está suspendido. Escríbenos por WhatsApp para resolverlo."
            : "Tu cuenta está pendiente de aprobación. Puedes explorar los cursos; para ver el contenido solicita tu acceso por WhatsApp."}
        </p>
        <BotonSolicitarAcceso className="shrink-0 !px-4 !py-2" />
      </div>
    </div>
  );
}
