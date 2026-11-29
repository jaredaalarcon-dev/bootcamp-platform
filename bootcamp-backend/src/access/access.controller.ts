// src/access/access.controller.ts
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminAuthGuard } from '../auth/guards/admin-auth.guard';
import { AccessService } from './access.service';
import { CambiarAccesoDto } from './dto/access.dto';

@ApiTags('Acceso')
@ApiBearerAuth()
@Controller('access')
@UseGuards(JwtAuthGuard)
export class AccessController {
  constructor(private readonly access: AccessService) {}

  @Get('me')
  @ApiOperation({
    summary: 'Estado de mi cuenta: pendiente, aprobado o bloqueado',
  })
  async me(@Request() req: any) {
    return {
      success: true,
      data: { estado: await this.access.estado(req.user) },
    };
  }
}

@ApiTags('Admin · Aprobar alumnos')
@ApiBearerAuth()
@Controller('admin/access')
@UseGuards(JwtAuthGuard, AdminAuthGuard)
export class AdminAccessController {
  constructor(private readonly access: AccessService) {}

  @Get()
  @ApiOperation({
    summary: 'Alumnos por estado de acceso (buscar por nombre o correo)',
  })
  async list(@Query('estado') estado?: string, @Query('q') q?: string) {
    return {
      success: true,
      data: await this.access.listar(estado || undefined, q),
    };
  }

  @Get('counts')
  @ApiOperation({
    summary: 'Cuántos alumnos hay pendientes, aprobados y bloqueados',
  })
  async counts() {
    return { success: true, data: await this.access.conteos() };
  }

  @Patch(':userId')
  @ApiOperation({
    summary: 'Aprobar, bloquear o devolver a pendiente a un alumno',
  })
  async change(
    @Request() req: any,
    @Param('userId') userId: string,
    @Body() dto: CambiarAccesoDto,
  ) {
    return {
      success: true,
      data: await this.access.cambiar(userId, dto.estado, req.user),
    };
  }
}
