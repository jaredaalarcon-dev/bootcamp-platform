-- ═══════════════════════════════════════════════════════════════════════════
-- Actualización: aprobación de alumnos (contenido de pago)
--
-- Los alumnos nuevos se registran gratis y pueden explorar, pero el contenido
-- (videos, recursos, cuestionarios, constancias) se abre cuando el admin
-- aprueba su cuenta en «Aprobar alumnos».
--
-- Cómo usarlo: Supabase → SQL Editor → New query → pega todo este archivo → Run.
-- Es seguro ejecutarlo más de una vez. Los alumnos que YA existen quedan
-- APROBADOS (siguen igual que hoy); solo los nuevos esperan aprobación.
-- ═══════════════════════════════════════════════════════════════════════════

-- 1. Columna nueva: todos los perfiles actuales quedan «aprobado»
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS access_status character varying(20) NOT NULL DEFAULT 'aprobado';

-- 2. A partir de ahora, cada cuenta nueva empieza «pendiente»
ALTER TABLE public.profiles ALTER COLUMN access_status SET DEFAULT 'pendiente';

-- 3. Quién y cuándo cambió el acceso por última vez
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS access_updated_at timestamp with time zone;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS access_updated_by uuid;

-- 4. Solo se aceptan estos tres estados
DO $$
BEGIN
  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_access_status_check
    CHECK (access_status IN ('pendiente', 'aprobado', 'bloqueado'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_profiles_access_status ON public.profiles (access_status);

-- Comprobación: cuántas cuentas hay en cada estado
SELECT access_status, count(*) FROM public.profiles GROUP BY access_status;
