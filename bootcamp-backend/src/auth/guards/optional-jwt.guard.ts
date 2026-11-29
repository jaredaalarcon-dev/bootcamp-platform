// src/auth/guards/optional-jwt.guard.ts
// Para rutas públicas que muestran más datos si hay sesión: si el token es
// válido, deja el usuario en req.user; si no hay token (o venció), sigue como visitante.
import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  handleRequest<TUser = any>(_err: unknown, user: TUser): TUser {
    return (user || null) as TUser;
  }
}
