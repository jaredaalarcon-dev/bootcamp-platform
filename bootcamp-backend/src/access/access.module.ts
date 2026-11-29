// src/access/access.module.ts
import { Global, Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { AccessService } from './access.service';
import { AccesoAprobadoGuard } from './access.guard';
import { AccessController, AdminAccessController } from './access.controller';

@Global()
@Module({
  imports: [NotificationsModule],
  controllers: [AccessController, AdminAccessController],
  providers: [AccessService, AccesoAprobadoGuard],
  exports: [AccessService, AccesoAprobadoGuard],
})
export class AccessModule {}
