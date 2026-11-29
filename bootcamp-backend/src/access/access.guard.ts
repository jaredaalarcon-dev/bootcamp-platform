// src/access/access.guard.ts
// Úsalo DESPUÉS de JwtAuthGuard: deja pasar solo a alumnos aprobados (y admins).
//   @UseGuards(JwtAuthGuard, AccesoAprobadoGuard)
import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { AccessService } from './access.service';

@Injectable()
export class AccesoAprobadoGuard implements CanActivate {
  constructor(private access: AccessService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    await this.access.exigir(req.user);
    return true;
  }
}
