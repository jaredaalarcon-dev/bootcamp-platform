// src/app/courses/[id]/page.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { useCoursesApi } from "@/hooks/useCoursesApi";
import { useProgressApi } from "@/hooks/useProgressApi";
import { useAuth } from "@/hooks/useAuth";
import { StudentLayout } from "@/components/ui/StudentLayout";
import { SecureVideoPlayer } from "@/components/ui/SecureVideoPlayer";
import { useEstadoAcceso } from "@/hooks/useAccessApi";
import { AccesoBloqueado, BotonSolicitarAcceso } from "@/components/course/AccesoBloqueado";
import { CourseResourcesPanel } from "@/components/ui/CourseResourcesPanel";
import { LessonQuestions } from "@/components/course/LessonQuestions";
import { QuizPlayer } from "@/components/course/QuizPlayer";
import { CourseReviews } from "@/components/course/CourseReviews";
import { Stars } from "@/components/ui/Stars";
import { CuestionarioResumen, ResultadoCuestionario, quizzesApi, reviewsApi } from "@/hooks/useCommunityApi";
import Link from "next/link";
import toast from "react-hot-toast";

// ── Tipos ───────────────────────────────────────────────────────────────────
interface Video  { id: string; title: string; videoUrl: string; duration: number; }
interface Lesson { id: string; title: string; description: string; orderNumber: number; video?: Video; }
interface Module { id: string; title: string; orderNumber: number; lessons: Lesson[]; }
interface Course { id: string; title: string; description: string; image: string; category?: { name: string }; modules: Module[]; }

type Tab = "modulos" | "acerca" | "recursos" | "resenas";

const TABS: [Tab, string][] = [["modulos", "Módulos"], ["acerca", "Acerca del curso"], ["recursos", "Recursos"], ["resenas", "Reseñas"]];

// ── Ítem de cuestionario en la lista de lecciones ───────────────────────────
function QuizItem({ quiz, active, onClick, etiqueta }: { quiz: CuestionarioResumen; active: boolean; onClick: () => void; etiqueta: string }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all text-sm ${
        active ? "bg-[rgba(227,30,36,0.1)] border border-[#E31E24]/40" : "hover:bg-gray-800/60"
      }`}
    >
      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
        quiz.passed ? "bg-emerald-500 text-white" : "bg-[rgba(227,30,36,0.15)] text-[#E31E24]"
      }`}>
        {quiz.passed ? (
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
        ) : (
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block line-clamp-1 ${active ? "text-[#E31E24] font-medium" : "text-gray-300"}`}>{quiz.title}</span>
        <span className="block text-[11px] text-gray-500">
          {etiqueta} · {quiz.attempts > 0 ? `Mejor nota ${quiz.bestScore}%` : `${quiz.questionCount} preguntas`}
        </span>
      </span>
    </button>
  );
}

// ── Indicador de lección ────────────────────────────────────────────────────
function LessonIndicator({ completed, active, num }: { completed: boolean; active: boolean; num: number }) {
  if (completed) return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#00C0E7] text-white">
      <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
      </svg>
    </span>
  );
  if (active) return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#00C0E7] text-white text-xs font-bold">
      {num}
    </span>
  );
  return (
    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-gray-600 text-gray-500 text-xs font-bold">
      {num}
    </span>
  );
}

// ── Página principal ────────────────────────────────────────────────────────
export default function CourseDetailPage() {
  const router   = useRouter();
  const params   = useParams();
  const courseId = params?.id as string;
  const { getToken } = useAuth();
  const { getCourseById, enrollCourse, checkEnrollment, loading } = useCoursesApi();
  const { getCourseProgress, toggleLesson } = useProgressApi();

  const [course,         setCourse]         = useState<Course | null>(null);
  const [enrolled,       setEnrolled]       = useState(false);
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [completadas,    setCompletadas]    = useState<string[]>([]);
  const [porcentaje,     setPorcentaje]     = useState(0);
  const [guardando,      setGuardando]      = useState(false);
  const [activeTab,      setActiveTab]      = useState<Tab>("modulos");
  const [quizzes,        setQuizzes]        = useState<CuestionarioResumen[]>([]);
  const [selectedQuizId, setSelectedQuizId] = useState<string | null>(null);
  const [rating,         setRating]         = useState<{ promedio: number; total: number } | null>(null);
  const contenidoRef = useRef<HTMLDivElement>(null);
  // Cuenta sin aprobar: puede explorar el temario, pero no abrir el contenido
  const estadoAcceso = useEstadoAcceso();
  const sinAcceso = estadoAcceso === "pendiente" || estadoAcceso === "bloqueado";

  useEffect(() => {
    if (!getToken()) { router.push("/login"); return; }
    if (courseId) { loadCourse(); loadEnrollment(); loadProgress(); loadQuizzes(); loadRating(); }
  }, [courseId]);

  async function loadQuizzes() {
    try {
      const lista = await quizzesApi.forCourse(courseId);
      setQuizzes(lista);
      // ?examen=final (desde la notificación o la página del certificado)
      if (new URLSearchParams(window.location.search).get("examen") === "final") {
        const fin = lista.find((q) => q.isFinal);
        if (fin) setSelectedQuizId(fin.id);
      }
    } catch { setQuizzes([]); }
  }
  async function loadRating() {
    try {
      const r = await reviewsApi.summary();
      setRating(r[courseId] ?? null);
    } catch { setRating(null); }
  }

  async function loadCourse() {
    const r = await getCourseById(courseId);
    if (r.success && r.data) {
      setCourse(r.data);
      // Lección pedida en el enlace (?leccion=…), por ejemplo desde una notificación
      const pedida = new URLSearchParams(window.location.search).get("leccion");
      const todas: Lesson[] = r.data.modules?.flatMap((m: Module) => m.lessons) ?? [];
      const elegida = (pedida && todas.find((l) => l.id === pedida)) || r.data.modules?.[0]?.lessons?.[0];
      if (elegida) setSelectedLesson(elegida);
      if (pedida && window.location.hash === "#preguntas") {
        setTimeout(() => document.getElementById("preguntas")?.scrollIntoView({ behavior: "smooth", block: "start" }), 700);
      }
    }
  };
  async function loadEnrollment() {
    const r = await checkEnrollment(courseId);
    setEnrolled(r.enrolled);
  };
  async function loadProgress() {
    const r = await getCourseProgress(courseId);
    if (r.success && r.data) {
      setCompletadas(r.data.completedLessonIds || []);
      setPorcentaje(r.data.percentage || 0);
    }
  };

  const handleEnroll = async () => {
    const r = await enrollCourse(courseId);
    if (r.success) { setEnrolled(true); loadQuizzes(); toast.success("¡Inscrito! Comienza a aprender."); }
    else toast.error(r.error || "Error al inscribirse");
  };

  const estaCompletada = (id: string) => completadas.includes(id);

  const handleToggle = async () => {
    if (!selectedLesson) return;
    const yaEstaba = estaCompletada(selectedLesson.id);
    setGuardando(true);
    const r = await toggleLesson(selectedLesson.id, !yaEstaba);
    setGuardando(false);
    if (!r.success) { toast.error(r.error || "No se pudo guardar"); return; }

    setCompletadas((prev) =>
      yaEstaba ? prev.filter((id) => id !== selectedLesson.id) : [...prev, selectedLesson.id],
    );
    if (r.data?.course?.percentage !== undefined) {
      setPorcentaje(r.data.course.percentage);
      if (r.data.course.percentage === 100) {
        toast.success("🎉 ¡Completaste el curso!");
        return;
      }
    }
    toast.success(yaEstaba ? "Lección desmarcada" : "✓ Lección marcada como completada");
  };

  // ── Elegir lección o cuestionario ─────────────────────────────────────────
  const irAlContenido = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setTimeout(() => contenidoRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    }
  };
  const elegirLeccion = (l: Lesson, bajar = true) => {
    setSelectedQuizId(null);
    setSelectedLesson(l);
    if (bajar) irAlContenido();
  };
  const elegirQuiz = (id: string) => {
    setSelectedQuizId(id);
    irAlContenido();
  };
  const examenFinal = quizzes.find((q) => q.isFinal) ?? null;
  const elegirExamenFinal = () => {
    if (!examenFinal) return;
    if (porcentaje < 100) { toast("Completa el 100 % del curso para desbloquear el examen final", { icon: "🔒" }); return; }
    elegirQuiz(examenFinal.id);
  };
  const quizzesDeLeccion = (lessonId: string) => quizzes.filter((q) => q.lessonId === lessonId);
  const quizzesDeModulo  = (moduleId: string) => quizzes.filter((q) => q.moduleId === moduleId);
  const quizActual = quizzes.find((q) => q.id === selectedQuizId) ?? null;
  const alTerminarQuiz = (id: string, r: ResultadoCuestionario) =>
    setQuizzes((prev) => prev.map((q) => (q.id === id ? { ...q, bestScore: r.bestScore, attempts: r.attempts, passed: q.passed || r.passed } : q)));

  // ── Navegación Anterior / Siguiente ───────────────────────────────────────
  const flatLessons: Lesson[] = course?.modules?.flatMap((m) => m.lessons) ?? [];
  const currentIdx = flatLessons.findIndex((l) => l.id === selectedLesson?.id);
  const prevLesson = currentIdx > 0 ? flatLessons[currentIdx - 1] : null;
  const nextLesson = currentIdx < flatLessons.length - 1 ? flatLessons[currentIdx + 1] : null;

  // Dónde está el cuestionario elegido y qué lección sigue
  const ctxQuiz = (() => {
    if (!quizActual || !course) return { texto: "", siguiente: null as Lesson | null };
    if (quizActual.isFinal) return { texto: "Examen final del curso", siguiente: null as Lesson | null };
    if (quizActual.lessonId) {
      const i = flatLessons.findIndex((l) => l.id === quizActual.lessonId);
      return { texto: `Después de la lección: ${flatLessons[i]?.title ?? ""}`, siguiente: flatLessons[i + 1] ?? null };
    }
    const m = course.modules.find((x) => x.id === quizActual.moduleId);
    const ultima = m?.lessons[m.lessons.length - 1];
    const i = ultima ? flatLessons.findIndex((l) => l.id === ultima.id) : -1;
    return { texto: m ? `Al final del módulo ${m.orderNumber}: ${m.title}` : "", siguiente: i >= 0 ? flatLessons[i + 1] ?? null : null };
  })();

  // ── Progreso por módulo ───────────────────────────────────────────────────
  const modProgress = (mod: Module) => ({
    completed: mod.lessons.filter((l) => completadas.includes(l.id)).length,
    total: mod.lessons.length,
  });

  // ── Ir a la primera lección incompleta ────────────────────────────────────
  const continuarCurso = () => {
    const primera = flatLessons.find((l) => !completadas.includes(l.id));
    if (primera) elegirLeccion(primera);
    setActiveTab("modulos");
  };

  // ── Loading ───────────────────────────────────────────────────────────────
  if (!course) return (
    <div className="flex h-screen items-center justify-center bg-[#0d0d0d]">
      <div className="spinner-cyan" />
    </div>
  );

  const totalLessons = flatLessons.length;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <StudentLayout>
      <div className="p-4 sm:p-6 space-y-5">

        {/* ── Breadcrumb ─────────────────────────────────────────────────── */}
        <nav className="flex items-center gap-2 text-sm text-gray-500">
          <Link href="/my-courses" className="hover:text-[#00C0E7] transition-colors">Mis cursos</Link>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
          </svg>
          <span className="text-white truncate min-w-0 max-w-xs">{course.title}</span>
        </nav>

        {/* ── Card cabecera del curso ─────────────────────────────────────── */}
        <div className="bg-[#111827] border border-[rgba(0,192,231,0.2)] rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center gap-5">
          {/* Thumbnail */}
          <div className="w-full sm:w-40 h-24 shrink-0 rounded-xl overflow-hidden bg-gray-800">
            {course.image ? (
              <img src={course.image} alt={course.title} className="h-full w-full object-cover" />
            ) : (
              <div className="h-full flex items-center justify-center bg-gray-900">
                <svg className="w-8 h-8 text-gray-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M15 10l4.553-2.069A1 1 0 0121 8.82v6.361a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" />
                </svg>
              </div>
            )}
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            {course.category?.name && (
              <span className="text-[#00C0E7] text-xs font-bold uppercase tracking-wide">{course.category.name}</span>
            )}
            <h1 className="font-brand text-[#00C0E7] text-xl uppercase tracking-wide mt-0.5 line-clamp-1">
              {course.title}
            </h1>
            <p className="text-gray-400 text-xs mt-1 line-clamp-1">{course.description}</p>
            {rating && rating.total > 0 && (
              <button onClick={() => setActiveTab("resenas")} className="mt-1.5 flex items-center gap-1.5 text-xs" aria-label="Ver reseñas">
                <span className="font-bold text-[#F5B301]">{rating.promedio.toFixed(1)}</span>
                <Stars value={rating.promedio} size={13} />
                <span className="text-gray-500">({rating.total})</span>
              </button>
            )}
            {/* Barra de progreso */}
            <div className="flex items-center gap-3 mt-3">
              <div className="flex-1 h-2 bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#00C0E7] rounded-full transition-all duration-500"
                  style={{ width: `${porcentaje}%` }}
                />
              </div>
              <span className="text-[#00C0E7] font-bold text-sm shrink-0">{porcentaje}%</span>
            </div>
          </div>

          {/* CTA */}
          <div className="shrink-0 w-full sm:w-auto">
            {sinAcceso ? (
              <BotonSolicitarAcceso curso={course.title} className="w-full sm:w-auto" />
            ) : enrolled ? (
              <button
                onClick={continuarCurso}
                className="btn-red w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 text-sm"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
                Continuar curso
              </button>
            ) : (
              <button
                onClick={handleEnroll}
                disabled={loading}
                className="btn-red w-full sm:w-auto px-5 py-2.5 text-sm disabled:opacity-60"
              >
                {loading ? "Inscribiendo..." : "Inscribirse al curso"}
              </button>
            )}
          </div>
        </div>

        {/* ── Pestañas ───────────────────────────────────────────────────── */}
        <div className="flex border-b border-gray-800 gap-1 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
          {TABS.map(([tab, texto]) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2.5 text-sm font-semibold transition-colors border-b-2 -mb-px whitespace-nowrap shrink-0 ${
                activeTab === tab
                  ? "border-[#00C0E7] text-[#00C0E7]"
                  : "border-transparent text-gray-500 hover:text-gray-300"
              }`}
            >
              {texto}
              {tab === "resenas" && rating && rating.total > 0 && <span className="ml-1.5 text-xs text-gray-500">({rating.total})</span>}
            </button>
          ))}
        </div>

        {/* ── Pestaña: Módulos ───────────────────────────────────────────── */}
        {activeTab === "modulos" && (
          <div className="grid gap-5 lg:grid-cols-[280px_1fr]">

            {/* Lista de módulos y lecciones */}
            <div className="space-y-5 lg:max-h-[600px] lg:overflow-y-auto lg:pr-2">
              {course.modules?.map((mod) => {
                const { completed, total } = modProgress(mod);
                const allDone = completed === total && total > 0;
                return (
                  <div key={mod.id}>
                    {/* Cabecera del módulo */}
                    <div className="flex items-center justify-between mb-2">
                      <h3 className={`text-sm font-bold ${allDone ? "text-[#00C0E7]" : "text-white"}`}>
                        Módulo {mod.orderNumber}: {mod.title}
                      </h3>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                        allDone
                          ? "bg-[rgba(0,192,231,0.15)] text-[#00C0E7]"
                          : "bg-gray-800 text-gray-400"
                      }`}>
                        {completed}/{total}
                      </span>
                    </div>

                    {/* Lecciones del módulo */}
                    <div className="space-y-1">
                      {mod.lessons?.map((lesson, lIdx) => {
                        const done   = estaCompletada(lesson.id);
                        const active = !selectedQuizId && selectedLesson?.id === lesson.id;
                        return (
                          <div key={lesson.id} className="space-y-1">
                          <button
                            onClick={() => elegirLeccion(lesson)}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all text-sm ${
                              active
                                ? "bg-[rgba(0,192,231,0.12)] border border-[#00C0E7]/40"
                                : "hover:bg-gray-800/60"
                            }`}
                          >
                            {sinAcceso ? (
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gray-800 text-gray-400" aria-label="Bloqueada">
                                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                              </span>
                            ) : (
                              <LessonIndicator completed={done} active={active} num={lIdx + 1} />
                            )}
                            <span className={`line-clamp-1 ${
                              active ? "text-[#00C0E7] font-medium" : done ? "text-gray-300" : "text-gray-400"
                            }`}>
                              {lesson.title}
                            </span>
                          </button>
                          {quizzesDeLeccion(lesson.id).map((q) => (
                            <div key={q.id} className="pl-4">
                              <QuizItem quiz={q} active={selectedQuizId === q.id} onClick={() => elegirQuiz(q.id)} etiqueta="Cuestionario" />
                            </div>
                          ))}
                          </div>
                        );
                      })}
                      {quizzesDeModulo(mod.id).map((q) => (
                        <QuizItem key={q.id} quiz={q} active={selectedQuizId === q.id} onClick={() => elegirQuiz(q.id)} etiqueta="Examen del módulo" />
                      ))}
                    </div>
                  </div>
                );
              })}

              {/* Examen final: se desbloquea al 100 % */}
              {examenFinal && (
                <div className="pt-1">
                  <p className="text-sm font-bold text-white mb-2">Examen final</p>
                  <button
                    onClick={elegirExamenFinal}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-all text-sm border ${
                      selectedQuizId === examenFinal.id
                        ? "bg-[rgba(227,30,36,0.1)] border-[#E31E24]/50"
                        : porcentaje < 100 ? "border-gray-800 opacity-70" : "border-[#E31E24]/30 hover:bg-gray-800/60"
                    }`}
                  >
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                      examenFinal.passed ? "bg-emerald-500 text-white" : porcentaje < 100 ? "bg-gray-800 text-gray-500" : "bg-[#E31E24] text-white"
                    }`}>
                      {examenFinal.passed ? (
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                      ) : porcentaje < 100 ? (
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
                      ) : (
                        <span className="text-base leading-none">🏆</span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-gray-200 line-clamp-1">{examenFinal.title}</span>
                      <span className="block text-[11px] text-gray-500">
                        {examenFinal.passed
                          ? `Aprobado con ${examenFinal.bestScore}% · constancia habilitada`
                          : porcentaje < 100 ? `Se desbloquea al 100 % (llevas ${porcentaje} %)` : `${examenFinal.questionCount} preguntas · necesario para tu constancia`}
                      </span>
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Reproductor y contenido de la lección */}
            <div className="space-y-4 scroll-mt-4 min-w-0" ref={contenidoRef}>
              {sinAcceso && estadoAcceso ? (
                <AccesoBloqueado estado={estadoAcceso} curso={course.title} />
              ) : selectedQuizId ? (
                enrolled ? (
                  <QuizPlayer
                    key={selectedQuizId}
                    quizId={selectedQuizId}
                    contexto={ctxQuiz.texto}
                    onTerminado={(r) => alTerminarQuiz(selectedQuizId, r)}
                    onSiguiente={ctxQuiz.siguiente ? () => elegirLeccion(ctxQuiz.siguiente!) : undefined}
                    courseId={courseId}
                  />
                ) : (
                  <div className="bg-[#111827] border border-[rgba(0,192,231,0.15)] rounded-2xl p-8 text-center">
                    <p className="text-white font-semibold">{quizActual?.title}</p>
                    <p className="text-gray-500 text-sm mt-1 mb-4">Inscríbete al curso para resolver este cuestionario.</p>
                    <button onClick={handleEnroll} disabled={loading} className="btn-red text-sm px-6 py-2 disabled:opacity-60">
                      {loading ? "Inscribiendo..." : "Inscribirse al curso"}
                    </button>
                  </div>
                )
              ) : selectedLesson ? (
                <>
                  {/* Título + navegación */}
                  <div className="flex items-start justify-between gap-4">
                    <h2 className="text-white font-bold text-lg">{selectedLesson.title}</h2>
                    <div className="flex shrink-0 gap-2">
                      <button
                        onClick={() => prevLesson && elegirLeccion(prevLesson, false)}
                        disabled={!prevLesson}
                        className="btn-cyan text-xs px-3 py-1.5 flex items-center gap-1 disabled:opacity-30"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                        </svg>
                        Anterior
                      </button>
                      <button
                        onClick={() => nextLesson && elegirLeccion(nextLesson, false)}
                        disabled={!nextLesson}
                        className="btn-cyan text-xs px-3 py-1.5 flex items-center gap-1 disabled:opacity-30"
                      >
                        Siguiente
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* Video */}
                  {selectedLesson.video?.videoUrl ? (
                    <SecureVideoPlayer
                      key={selectedLesson.id}
                      url={selectedLesson.video.videoUrl}
                      title={selectedLesson.title}
                      onNext={nextLesson ? () => elegirLeccion(nextLesson, false) : undefined}
                    />
                  ) : (
                    <div className="bg-[#111827] border border-[rgba(0,192,231,0.15)] rounded-2xl h-48 flex items-center justify-center">
                      <p className="text-gray-600 text-sm">Esta lección no tiene video asignado.</p>
                    </div>
                  )}

                  {/* Descripción */}
                  {selectedLesson.description && (
                    <div className="bg-[#111827] border border-[rgba(0,192,231,0.15)] rounded-2xl p-5">
                      <h3 className="text-white font-semibold text-sm mb-2">Descripción</h3>
                      <p className="text-gray-400 text-sm leading-relaxed">{selectedLesson.description}</p>
                    </div>
                  )}

                  {/* Botón marcar como completada */}
                  {enrolled && (
                    <button
                      onClick={handleToggle}
                      disabled={guardando}
                      className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-semibold border-2 transition-all disabled:opacity-60 ${
                        estaCompletada(selectedLesson.id)
                          ? "border-gray-600 text-gray-400 bg-gray-800 hover:bg-gray-700"
                          : "border-[#00C0E7] text-[#00C0E7] hover:bg-[rgba(0,192,231,0.1)]"
                      }`}
                    >
                      {guardando ? (
                        <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-gray-400 border-t-transparent" />
                      ) : (
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round"
                            d={estaCompletada(selectedLesson.id)
                              ? "M6 18L18 6M6 6l12 12"
                              : "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"} />
                        </svg>
                      )}
                      {guardando
                        ? "Guardando..."
                        : estaCompletada(selectedLesson.id)
                          ? "Desmarcar lección"
                          : "Marcar como completada"}
                    </button>
                  )}

                  {enrolled && porcentaje === 100 && (examenFinal && !examenFinal.passed ? (
                    <button
                      onClick={elegirExamenFinal}
                      className="btn-red w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm"
                    >
                      🏆 Rendir el examen final para obtener tu constancia
                    </button>
                  ) : (
                    <Link
                      href={`/certificates/${courseId}`}
                      className="btn-red w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm"
                    >
                      🏆 Ver mi constancia
                    </Link>
                  ))}

                  {/* Cuestionarios de esta lección y del módulo (si es la última lección) */}
                  {(() => {
                    const mod = course.modules.find((m) => m.lessons.some((l) => l.id === selectedLesson.id));
                    const esUltima = mod && mod.lessons[mod.lessons.length - 1]?.id === selectedLesson.id;
                    const lista = [
                      ...quizzesDeLeccion(selectedLesson.id).map((q) => ({ q, t: "Cuestionario de esta lección" })),
                      ...(esUltima && mod ? quizzesDeModulo(mod.id).map((q) => ({ q, t: `Examen del módulo ${mod.orderNumber}` })) : []),
                    ];
                    return lista.map(({ q, t }) => (
                      <div key={q.id} className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl border border-[rgba(227,30,36,0.3)] bg-[rgba(227,30,36,0.06)] p-4">
                        <div className="flex-1 min-w-0">
                          <p className="text-[#E31E24] text-[11px] font-bold uppercase tracking-wide">{t}</p>
                          <p className="text-white font-semibold text-sm">{q.title}</p>
                          <p className="text-gray-500 text-xs mt-0.5">
                            {q.questionCount} preguntas · Apruebas con {q.passingScore}%
                            {q.attempts > 0 && <> · Tu mejor nota: <span className={q.passed ? "text-emerald-400 font-semibold" : ""}>{q.bestScore}%</span></>}
                          </p>
                        </div>
                        <button onClick={() => elegirQuiz(q.id)} className="btn-red text-sm px-5 py-2 shrink-0">
                          {q.passed ? "Repasar" : q.attempts > 0 ? "Intentar de nuevo" : "Resolver ahora"}
                        </button>
                      </div>
                    ));
                  })()}

                  <LessonQuestions key={`preguntas-${selectedLesson.id}`} lessonId={selectedLesson.id} enrolled={enrolled} />

                  {!enrolled && (
                    <div className="bg-[#111827] border border-[rgba(0,192,231,0.15)] rounded-2xl p-4 text-center">
                      <p className="text-gray-500 text-sm mb-3">Inscríbete para registrar tu avance y desbloquear todas las funciones.</p>
                      <button onClick={handleEnroll} disabled={loading} className="btn-red text-sm px-6 py-2 disabled:opacity-60">
                        {loading ? "Inscribiendo..." : "Inscribirse al curso"}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="bg-[#111827] border border-[rgba(0,192,231,0.15)] rounded-2xl p-12 text-center">
                  <p className="text-gray-500 text-sm">Selecciona una lección del panel izquierdo para comenzar.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Pestaña: Acerca del curso ───────────────────────────────────── */}
        {activeTab === "acerca" && (
          <div className="bg-[#111827] border border-[rgba(0,192,231,0.15)] rounded-2xl p-7">
            <h2 className="font-brand text-[#00C0E7] text-xl uppercase tracking-wide mb-4">
              Acerca del Curso
            </h2>
            <p className="text-gray-300 leading-relaxed">{course.description}</p>
            <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div className="bg-[rgba(0,192,231,0.05)] border border-[rgba(0,192,231,0.15)] rounded-xl p-4 text-center">
                <p className="font-brand text-[#00C0E7] text-2xl">{course.modules?.length ?? 0}</p>
                <p className="text-gray-400 text-xs mt-1">Módulos</p>
              </div>
              <div className="bg-[rgba(0,192,231,0.05)] border border-[rgba(0,192,231,0.15)] rounded-xl p-4 text-center">
                <p className="font-brand text-[#00C0E7] text-2xl">{totalLessons}</p>
                <p className="text-gray-400 text-xs mt-1">Lecciones</p>
              </div>
              <div className="bg-[rgba(0,192,231,0.05)] border border-[rgba(0,192,231,0.15)] rounded-xl p-4 text-center">
                <p className="font-brand text-[#00C0E7] text-2xl">{porcentaje}%</p>
                <p className="text-gray-400 text-xs mt-1">Tu progreso</p>
              </div>
            </div>
          </div>
        )}

        {/* ── Pestaña: Recursos ──────────────────────────────────────────── */}
        {activeTab === "recursos" && (sinAcceso && estadoAcceso
          ? <AccesoBloqueado estado={estadoAcceso} curso={course.title} />
          : <CourseResourcesPanel courseId={courseId} enrolled={enrolled} />)}

        {/* ── Pestaña: Reseñas ───────────────────────────────────────────── */}
        {activeTab === "resenas" && (
          <CourseReviews courseId={courseId} porcentaje={porcentaje} onCambio={(promedio, total) => setRating(total ? { promedio, total } : null)} />
        )}

      </div>
    </StudentLayout>
  );
}
