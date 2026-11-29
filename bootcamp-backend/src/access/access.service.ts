// src/access/access.service.ts
// Aprobación de alumnos: el registro es gratis y permite explorar, pero el
// contenido (videos, recursos, cuestionarios, constancias…) se abre solo cuando
// el admin aprueba la cuenta. El estado vive en profiles.access_status.
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { NotificationsService } from '../notifications/notifications.service';
import { N8nService } from '../integrations/n8n.service';

export type EstadoAcceso = 'pendiente' | 'aprobado' | 'bloqueado';
export const ESTADOS_ACCESO: EstadoAcceso[] = [
  'pendiente',
  'aprobado',
  'bloqueado',
];
interface UsuarioJwt {
  sub: string;
  role?: string;
  email?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// El estado se recuerda unos segundos para no consultar la base en cada clic.
// Al aprobar o bloquear desde el panel se borra al instante.
const SEGUNDOS_CACHE = 15;

@Injectable()
export class AccessService {
  private readonly logger = new Logger(AccessService.name);
  private cache = new Map<string, { estado: EstadoAcceso; hasta: number }>();
  // Si todavía no se ejecutó el SQL de esta función, nadie queda bloqueado.
  private sinColumna = false;

  constructor(
    @InjectDataSource() private dataSource: DataSource,
    private notifications: NotificationsService,
    private n8n: N8nService,
  ) {}

  private esColumnaFaltante(e: unknown) {
    return (e as { code?: string })?.code === '42703';
  }
  private avisarSinColumna() {
    if (!this.sinColumna) {
      this.sinColumna = true;
      this.logger.warn(
        'Falta la columna profiles.access_status: ejecuta database/2026-11-acceso-alumnos.sql en Supabase. Mientras tanto todos tienen acceso.',
      );
    }
  }

  /** Estado de la cuenta (los admins siempre «aprobado»). */
  async estado(user: UsuarioJwt | null | undefined): Promise<EstadoAcceso> {
    if (!user?.sub) return 'pendiente';
    if (user.role === 'admin') return 'aprobado';
    const guardado = this.cache.get(user.sub);
    if (guardado && guardado.hasta > Date.now()) return guardado.estado;

    let estado: EstadoAcceso = 'pendiente';
    try {
      const filas: { access_status: string }[] = await this.dataSource.query(
        `SELECT access_status FROM profiles WHERE supabase_id::text = $1 LIMIT 1`,
        [user.sub],
      );
      const valor = filas[0]?.access_status;
      estado = ESTADOS_ACCESO.includes(valor as EstadoAcceso)
        ? (valor as EstadoAcceso)
        : 'pendiente';
    } catch (e) {
      if (!this.esColumnaFaltante(e)) throw e;
      this.avisarSinColumna();
      estado = 'aprobado';
    }
    this.cache.set(user.sub, {
      estado,
      hasta: Date.now() + SEGUNDOS_CACHE * 1000,
    });
    return estado;
  }

  async tieneAcceso(user: UsuarioJwt | null | undefined) {
    return (await this.estado(user)) === 'aprobado';
  }

  /** Lanza 401/403 si el usuario no puede usar el contenido. */
  async exigir(user: UsuarioJwt | null | undefined) {
    if (!user?.sub)
      throw new UnauthorizedException(
        'Inicia sesión para ver el contenido del curso',
      );
    const estado = await this.estado(user);
    if (estado === 'aprobado') return;
    throw new ForbiddenException({
      statusCode: 403,
      code: 'ACCESO_PENDIENTE',
      estado,
      message:
        estado === 'bloqueado'
          ? 'Tu acceso al contenido está suspendido. Escríbenos por WhatsApp para resolverlo.'
          : 'Tu cuenta aún no tiene acceso al contenido. Solicítalo por WhatsApp y te activamos.',
    });
  }

  // ── Panel admin ──────────────────────────────────────────────────────────
  async listar(estado?: string, q?: string) {
    if (estado && !ESTADOS_ACCESO.includes(estado as EstadoAcceso)) {
      throw new BadRequestException('Estado no válido');
    }
    const texto = (q ?? '').trim().slice(0, 80);
    const params: unknown[] = [];
    const condiciones = [`COALESCE(r.name, 'student') <> 'admin'`];
    if (estado) {
      params.push(estado);
      condiciones.push(`p.access_status = $${params.length}`);
    }
    if (texto) {
      params.push(`%${texto.replace(/[\\%_]/g, (c) => '\\' + c)}%`);
      const n = params.length;
      condiciones.push(
        `(p.email ILIKE $${n} OR COALESCE(p.first_name,'') ILIKE $${n} OR COALESCE(p.last_name,'') ILIKE $${n}
          OR (COALESCE(p.first_name,'') || ' ' || COALESCE(p.last_name,'')) ILIKE $${n})`,
      );
    }
    try {
      const filas: Record<string, unknown>[] = await this.dataSource.query(
        `SELECT p.supabase_id::text AS "userId", p.email, p.first_name AS "firstName", p.last_name AS "lastName",
                p.access_status AS estado, p.created_at AS "createdAt", p.access_updated_at AS "updatedAt",
                (SELECT count(*)::int FROM enrollments e WHERE e."userId"::text = p.supabase_id::text) AS cursos
           FROM profiles p LEFT JOIN roles r ON r.id = p.role_id
          WHERE ${condiciones.join(' AND ')}
          ORDER BY CASE p.access_status WHEN 'pendiente' THEN 0 WHEN 'bloqueado' THEN 1 ELSE 2 END, p.created_at DESC
          LIMIT 500`,
        params,
      );
      return { items: filas, ...(await this.conteos()) };
    } catch (e) {
      if (!this.esColumnaFaltante(e)) throw e;
      this.avisarSinColumna();
      throw new BadRequestException(
        'Primero ejecuta en Supabase el archivo database/2026-11-acceso-alumnos.sql',
      );
    }
  }

  async conteos() {
    try {
      const filas: { estado: string; total: number }[] =
        await this.dataSource.query(
          `SELECT p.access_status AS estado, count(*)::int AS total
           FROM profiles p LEFT JOIN roles r ON r.id = p.role_id
          WHERE COALESCE(r.name, 'student') <> 'admin'
          GROUP BY p.access_status`,
        );
      const c = { pendientes: 0, aprobados: 0, bloqueados: 0 };
      for (const f of filas) {
        if (f.estado === 'pendiente') c.pendientes = f.total;
        if (f.estado === 'aprobado') c.aprobados = f.total;
        if (f.estado === 'bloqueado') c.bloqueados = f.total;
      }
      return c;
    } catch (e) {
      if (!this.esColumnaFaltante(e)) throw e;
      this.avisarSinColumna();
      return { pendientes: 0, aprobados: 0, bloqueados: 0 };
    }
  }

  async cambiar(userId: string, estado: EstadoAcceso, admin: UsuarioJwt) {
    if (!UUID.test(userId ?? ''))
      throw new BadRequestException('Alumno no válido');
    if (!ESTADOS_ACCESO.includes(estado))
      throw new BadRequestException('Estado no válido');
    let filas: {
      email: string;
      first_name: string | null;
      anterior: string;
      rol: string | null;
    }[];
    try {
      filas = await this.dataSource.query(
        `SELECT p.email, p.first_name, p.access_status AS anterior, r.name AS rol
           FROM profiles p LEFT JOIN roles r ON r.id = p.role_id
          WHERE p.supabase_id::text = $1`,
        [userId],
      );
    } catch (e) {
      if (!this.esColumnaFaltante(e)) throw e;
      throw new BadRequestException(
        'Primero ejecuta en Supabase el archivo database/2026-11-acceso-alumnos.sql',
      );
    }
    const perfil = filas[0];
    if (!perfil) throw new NotFoundException('No existe ese alumno');
    if (perfil.rol === 'admin')
      throw new BadRequestException(
        'Los administradores siempre tienen acceso',
      );

    await this.dataSource.query(
      `UPDATE profiles SET access_status = $2, access_updated_at = now(), access_updated_by = $3 WHERE supabase_id::text = $1`,
      [userId, estado, UUID.test(admin?.sub ?? '') ? admin.sub : null],
    );
    this.cache.delete(userId);

    if (perfil.anterior !== estado) {
      if (estado === 'aprobado') {
        await this.notifications.notify(userId, {
          type: 'general',
          title: '¡Tu acceso fue aprobado! 🎉',
          message:
            'Ya puedes ver todos los videos, materiales, cuestionarios y obtener tu constancia. ¡Empieza cuando quieras!',
          link: '/courses',
        });
        this.n8n.emitir('alumno.aprobado', {
          userId,
          email: perfil.email,
          nombre: perfil.first_name,
        });
      } else if (estado === 'bloqueado') {
        await this.notifications.notify(userId, {
          type: 'general',
          title: 'Tu acceso al contenido fue suspendido',
          message: 'Escríbenos por WhatsApp si crees que es un error.',
          link: '/dashboard',
        });
      }
    }
    return { userId, estado };
  }
}
