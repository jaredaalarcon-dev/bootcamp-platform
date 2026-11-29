// src/access/ocultar-contenido.ts
// Para quien no tiene acceso: se dejan los títulos (para explorar el temario)
// y se quitan la dirección de los videos y el texto de las lecciones.
type Leccion = {
  content?: string | null;
  video?: { videoUrl?: string } | null;
};
type ConLecciones = { lessons?: Leccion[] | null };

function limpiarLeccion(l: Leccion) {
  if (!l) return;
  if ('content' in l) l.content = null;
  if (l.video) delete l.video.videoUrl;
}

export function ocultarModulo<T extends ConLecciones>(m: T): T {
  m?.lessons?.forEach(limpiarLeccion);
  return m;
}

export function ocultarCurso<T extends { modules?: ConLecciones[] | null }>(
  c: T,
): T {
  c?.modules?.forEach(ocultarModulo);
  return c;
}
