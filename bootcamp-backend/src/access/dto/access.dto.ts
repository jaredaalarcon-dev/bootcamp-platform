import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { ESTADOS_ACCESO, type EstadoAcceso } from '../access.service';

export class CambiarAccesoDto {
  @ApiProperty({ enum: ESTADOS_ACCESO, example: 'aprobado' })
  @IsIn(ESTADOS_ACCESO, {
    message: 'El estado debe ser pendiente, aprobado o bloqueado',
  })
  estado: EstadoAcceso;
}
