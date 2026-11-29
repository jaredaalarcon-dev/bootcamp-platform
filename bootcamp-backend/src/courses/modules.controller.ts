// src/courses/modules.controller.ts
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ModulesService } from './modules.service';
import { CreateModuleDto, UpdateModuleDto } from './dto/create-module.dto';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AdminAuthGuard } from '../auth/guards/admin-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt.guard';
import { AccessService } from '../access/access.service';
import { ocultarModulo } from '../access/ocultar-contenido';

@ApiTags('Modules')
@ApiBearerAuth()
@Controller('modules')
export class ModulesController {
  constructor(
    private readonly modulesService: ModulesService,
    private readonly access: AccessService,
  ) {}

  // OJO: las rutas con texto fijo van ANTES que las de ':id',
  // porque Nest resuelve en el orden en que están declaradas.
  @Get('course/:courseId')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Módulos de un curso, con lecciones y videos (sin aprobación: sin videos)' })
  async findByCourse(@Request() req: any, @Param('courseId') courseId: string) {
    const modulos = await this.modulesService.findByCourse(courseId);
    if (!(await this.access.tieneAcceso(req.user))) modulos.forEach(ocultarModulo);
    return modulos;
  }

  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'Obtener un módulo (sin aprobación: sin videos)' })
  async findOne(@Request() req: any, @Param('id') id: string) {
    const modulo = await this.modulesService.findOne(id);
    if (!(await this.access.tieneAcceso(req.user))) ocultarModulo(modulo);
    return modulo;
  }

  @Post()
  @UseGuards(JwtAuthGuard, AdminAuthGuard)
  @ApiOperation({ summary: 'Crear un módulo' })
  create(@Body() createModuleDto: CreateModuleDto) {
    return this.modulesService.create(createModuleDto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, AdminAuthGuard)
  @ApiOperation({ summary: 'Actualizar un módulo' })
  update(@Param('id') id: string, @Body() updateModuleDto: UpdateModuleDto) {
    return this.modulesService.update(id, updateModuleDto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, AdminAuthGuard)
  @ApiOperation({ summary: 'Eliminar un módulo y su contenido' })
  remove(@Param('id') id: string) {
    return this.modulesService.remove(id);
  }
}
