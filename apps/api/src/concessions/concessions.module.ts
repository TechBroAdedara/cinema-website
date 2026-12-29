import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ConcessionsController, PublicConcessionsController } from './concessions.controller';
import { ConcessionsService } from './concessions.service';
import { PickupsController } from './pickups.controller';
import { PickupsService } from './pickups.service';

@Module({
  imports: [AuthModule],
  controllers: [ConcessionsController, PublicConcessionsController, PickupsController],
  providers: [ConcessionsService, PickupsService],
})
export class ConcessionsModule {}
