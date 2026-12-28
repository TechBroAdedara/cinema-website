import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ConcessionsController, PublicConcessionsController } from './concessions.controller';
import { ConcessionsService } from './concessions.service';

@Module({
  imports: [AuthModule],
  controllers: [ConcessionsController, PublicConcessionsController],
  providers: [ConcessionsService],
})
export class ConcessionsModule {}
