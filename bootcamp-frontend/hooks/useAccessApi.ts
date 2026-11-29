// src/hooks/useAccessApi.ts
// Aprobación de alumnos: el registro es gratis y permite explorar; el contenido
// se abre cuando el admin aprueba la cuenta (se solicita por WhatsApp).
"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";
import { enlaceWhatsApp } from "@/lib/social";

export type EstadoAcceso = "pendiente" | "aprobado" | "bloqueado";

export interface AlumnoAcceso {
  userId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  estado: EstadoAcceso;
  createdAt: string;
  updatedAt: string | null;
  cursos: number;
}
export interface ConteosAcceso { pendientes: number; aprobados: number; bloqueados: number }

/** Se dispara cuando el admin aprueba o bloquea (actualiza el número del menú). */
export const EVENTO_ACCESO = "sijb:acceso";

// Una sola consulta compartida (el menú y la página la piden a la vez)
let enCurso: { promesa: Promise<EstadoAcceso>; hasta: number } | null = null;

export const accessApi = {
  me(): Promise<EstadoAcceso> {
    if (enCurso && enCurso.hasta > Date.now()) return enCurso.promesa;
    const promesa = apiClient.get("/access/me").then(({ data }) => data.data.estado as EstadoAcceso);
    enCurso = { promesa, hasta: Date.now() + 10_000 };
    promesa.catch(() => { enCurso = null; });
    return promesa;
  },
};

export const adminAccessApi = {
  async list(estado?: EstadoAcceso | "", q?: string): Promise<ConteosAcceso & { items: AlumnoAcceso[] }> {
    const { data } = await apiClient.get("/admin/access", { params: { estado: estado || undefined, q: q || undefined } });
    return data.data;
  },
  async counts(): Promise<ConteosAcceso> {
    const { data } = await apiClient.get("/admin/access/counts");
    return data.data;
  },
  async change(userId: string, estado: EstadoAcceso) {
    const { data } = await apiClient.patch(`/admin/access/${userId}`, { estado });
    if (typeof window !== "undefined") window.dispatchEvent(new Event(EVENTO_ACCESO));
    return data.data as { userId: string; estado: EstadoAcceso };
  },
};

/** ¿La respuesta de error es «cuenta sin aprobar»? */
export function esAccesoPendiente(e: unknown) {
  const d = (e as { response?: { status?: number; data?: { code?: string } } })?.response;
  return d?.status === 403 && d.data?.code === "ACCESO_PENDIENTE";
}

/** Enlace de WhatsApp con el mensaje listo para pedir acceso. */
export function whatsappSolicitarAcceso(datos: { nombre?: string | null; correo?: string | null; curso?: string | null }) {
  const partes = [
    "Hola, Soluciones Integrales JB 👋",
    `Me registré en SIJB Bootcamp y quiero solicitar acceso${datos.curso ? ` al curso «${datos.curso}»` : " a los cursos"}.`,
    datos.nombre ? `Nombre: ${datos.nombre}` : "",
    datos.correo ? `Correo registrado: ${datos.correo}` : "",
  ].filter(Boolean);
  return enlaceWhatsApp(partes.join("\n"));
}

/** Estado de acceso del alumno con sesión (null mientras carga). */
export function useEstadoAcceso() {
  const [estado, setEstado] = useState<EstadoAcceso | null>(null);
  useEffect(() => {
    let vivo = true;
    accessApi.me().then((e) => vivo && setEstado(e)).catch(() => vivo && setEstado("aprobado"));
    return () => { vivo = false; };
  }, []);
  return estado;
}
