// src/app/admin/access/page.tsx
// Aprobar alumnos: quien se registra puede explorar gratis, pero el contenido
// se abre cuando el admin aprueba su cuenta (lo solicita por WhatsApp).
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { adminAccessApi, AlumnoAcceso, ConteosAcceso, EstadoAcceso } from "@/hooks/useAccessApi";

type Filtro = EstadoAcceso | "";
const card = "bg-[#111827] border border-[rgba(0,192,231,0.15)] rounded-xl";
const fecha = (d: string | null) =>
  d ? new Date(d).toLocaleDateString("es-PE", { day: "2-digit", month: "short", year: "numeric" }) : "—";
const nombre = (a: AlumnoAcceso) => [a.firstName, a.lastName].filter(Boolean).join(" ").trim() || "Sin nombre";

const ETIQUETA: Record<EstadoAcceso, { texto: string; clase: string }> = {
  pendiente: { texto: "Pendiente", clase: "bg-amber-500/10 text-amber-400 border-amber-500/30" },
  aprobado: { texto: "Aprobado", clase: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" },
  bloqueado: { texto: "Bloqueado", clase: "bg-[rgba(227,30,36,0.1)] text-[#E31E24] border-[#E31E24]/30" },
};

function Estado({ e }: { e: EstadoAcceso }) {
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs ${ETIQUETA[e].clase}`}>{ETIQUETA[e].texto}</span>;
}

function Acciones({ a, ocupado, onCambiar }: { a: AlumnoAcceso; ocupado: boolean; onCambiar: (a: AlumnoAcceso, e: EstadoAcceso) => void }) {
  const base = "inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm transition-colors whitespace-nowrap disabled:opacity-50";
  return (
    <div className="flex flex-wrap gap-2">
      {a.estado !== "aprobado" && (
        <button disabled={ocupado} onClick={() => onCambiar(a, "aprobado")} className={`${base} border-emerald-500/40 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20`}>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
          Aprobar
        </button>
      )}
      {a.estado !== "bloqueado" && (
        <button disabled={ocupado} onClick={() => onCambiar(a, "bloqueado")} className={`${base} border-[#E31E24]/35 text-[#E31E24] hover:bg-[#E31E24]/10`}>
          {a.estado === "aprobado" ? "Quitar acceso" : "Rechazar"}
        </button>
      )}
      {a.estado === "bloqueado" && (
        <button disabled={ocupado} onClick={() => onCambiar(a, "pendiente")} className={`${base} border-gray-700 text-gray-300 hover:bg-white/5`}>
          Volver a pendiente
        </button>
      )}
    </div>
  );
}

export default function AdminAccessPage() {
  const [filtro, setFiltro] = useState<Filtro>("pendiente");
  const [buscar, setBuscar] = useState("");
  const [lista, setLista] = useState<AlumnoAcceso[] | null>(null);
  const [conteos, setConteos] = useState<ConteosAcceso | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState<{ a: AlumnoAcceso; e: EstadoAcceso } | null>(null);
  const pedido = useRef(0);

  const cargar = useCallback(async (f: Filtro, q: string) => {
    const n = ++pedido.current;
    try {
      const d = await adminAccessApi.list(f, q.trim());
      if (n !== pedido.current) return;
      setLista(d.items);
      setConteos({ pendientes: d.pendientes, aprobados: d.aprobados, bloqueados: d.bloqueados });
      setError(null);
    } catch (e) {
      if (n !== pedido.current) return;
      const msg = (e as { response?: { data?: { message?: string } } }).response?.data?.message;
      setError(msg || "No se pudo cargar la lista de alumnos");
      setLista([]);
    }
  }, []);

  // Busca al escribir (con una pequeña pausa)
  useEffect(() => {
    const t = setTimeout(() => cargar(filtro, buscar), buscar ? 300 : 0);
    return () => clearTimeout(t);
  }, [filtro, buscar, cargar]);

  const cambiar = async (a: AlumnoAcceso, e: EstadoAcceso) => {
    setOcupado(a.userId);
    try {
      await adminAccessApi.change(a.userId, e);
      toast.success(
        e === "aprobado" ? `${nombre(a)} ya tiene acceso. Se le avisó en sus notificaciones.`
        : e === "bloqueado" ? `${nombre(a)} ya no puede ver el contenido.`
        : `${nombre(a)} volvió a pendientes.`,
      );
      setConfirmar(null);
      await cargar(filtro, buscar);
    } catch (err) {
      const msg = (err as { response?: { data?: { message?: string | string[] } } }).response?.data?.message;
      toast.error(Array.isArray(msg) ? msg[0] : msg || "No se pudo cambiar el acceso");
    } finally {
      setOcupado(null);
    }
  };
  // Aprobar es inmediato; quitar o rechazar se confirma
  const pedirCambio = (a: AlumnoAcceso, e: EstadoAcceso) => (e === "bloqueado" ? setConfirmar({ a, e }) : cambiar(a, e));

  const FILTROS: [Filtro, string, number | undefined][] = [
    ["pendiente", "Pendientes", conteos?.pendientes],
    ["aprobado", "Aprobados", conteos?.aprobados],
    ["bloqueado", "Bloqueados", conteos?.bloqueados],
    ["", "Todos", conteos ? conteos.pendientes + conteos.aprobados + conteos.bloqueados : undefined],
  ];

  return (
    <div className="p-4 sm:p-6 space-y-5">
      <div>
        <h1 className="text-white">Aprobar alumnos</h1>
        <p className="text-gray-400 mt-1">
          Quien se registra puede explorar los cursos gratis. Para ver videos, materiales, cuestionarios y su constancia, el alumno te escribe por
          WhatsApp y tú lo apruebas aquí buscándolo por su nombre o correo.
        </p>
      </div>

      {/* Contadores: también sirven de filtro */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {FILTROS.map(([k, t, v]) => (
          <button key={t} onClick={() => setFiltro(k)}
            className={`${card} p-4 text-left transition-colors ${filtro === k ? "!border-[#00C0E7] bg-[rgba(0,192,231,0.08)]" : "hover:border-[rgba(0,192,231,0.4)]"}`}>
            <p className="text-gray-400">{t}</p>
            <p className="text-white text-2xl mt-1">{v ?? "—"}</p>
          </button>
        ))}
      </div>

      <input value={buscar} onChange={(e) => setBuscar(e.target.value)} type="search"
        placeholder="Buscar por nombre o correo (ej.: carla@gmail.com)" aria-label="Buscar alumno por nombre o correo"
        className="input-dark w-full" />

      {error ? (
        <div className={`${card} p-6 text-center`}><p className="text-amber-400">{error}</p></div>
      ) : lista === null ? (
        <div className="flex justify-center py-16"><div className="spinner-cyan" /></div>
      ) : lista.length === 0 ? (
        <div className={`${card} p-10 text-center`}>
          <p className="text-gray-300">
            {buscar ? "No hay alumnos con ese nombre o correo en esta lista." : filtro === "pendiente" ? "No hay alumnos esperando aprobación. 🎉" : "No hay alumnos en esta lista."}
          </p>
        </div>
      ) : (
        <>
          {/* Escritorio: tabla */}
          <div className={`${card} hidden md:block overflow-hidden`}>
            <table className="w-full">
              <thead>
                <tr className="text-left text-gray-400 border-b border-gray-800">
                  <th className="px-4 py-3">Alumno</th>
                  <th className="px-4 py-3">Registrado</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-center">Cursos</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {lista.map((a) => (
                  <tr key={a.userId} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <p className="text-white">{nombre(a)}</p>
                      <p className="text-gray-400 break-all">{a.email}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-300 whitespace-nowrap">{fecha(a.createdAt)}</td>
                    <td className="px-4 py-3"><Estado e={a.estado} /></td>
                    <td className="px-4 py-3 text-center text-gray-300">{a.cursos}</td>
                    <td className="px-4 py-3"><div className="flex justify-end"><Acciones a={a} ocupado={ocupado === a.userId} onCambiar={pedirCambio} /></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Celular: tarjetas */}
          <div className="md:hidden space-y-3">
            {lista.map((a) => (
              <div key={a.userId} className={`${card} p-4`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-white">{nombre(a)}</p>
                    <p className="text-gray-400 break-all">{a.email}</p>
                  </div>
                  <Estado e={a.estado} />
                </div>
                <p className="text-gray-400 mt-2">Registrado el {fecha(a.createdAt)} · {a.cursos} {a.cursos === 1 ? "curso" : "cursos"}</p>
                <div className="mt-3"><Acciones a={a} ocupado={ocupado === a.userId} onCambiar={pedirCambio} /></div>
              </div>
            ))}
          </div>
        </>
      )}

      {confirmar && (
        <div className="fixed inset-0 z-[95] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70" onClick={() => !ocupado && setConfirmar(null)} role="dialog" aria-modal="true" aria-labelledby="titulo-acceso">
          <div className="card-dark w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5" onClick={(e) => e.stopPropagation()}>
            <h2 id="titulo-acceso" className="text-white">{confirmar.a.estado === "aprobado" ? "¿Quitar el acceso?" : "¿Rechazar la solicitud?"}</h2>
            <p className="text-gray-300 mt-2 break-words">
              {nombre(confirmar.a)} ({confirmar.a.email}) podrá seguir explorando los cursos, pero no verá videos, materiales, cuestionarios ni su constancia.
              Puedes devolverle el acceso cuando quieras.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button onClick={() => setConfirmar(null)} disabled={!!ocupado} className="rounded-lg border border-gray-700 text-gray-300 hover:bg-white/5 py-2.5 disabled:opacity-50">Cancelar</button>
              <button onClick={() => cambiar(confirmar.a, "bloqueado")} disabled={!!ocupado} className="btn-red py-2.5 disabled:opacity-60">
                {ocupado ? "Guardando…" : confirmar.a.estado === "aprobado" ? "Sí, quitar acceso" : "Sí, rechazar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
