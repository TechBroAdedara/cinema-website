import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { CmsPagesController, PublicCmsPagesController } from './cms-pages.controller';
import { CmsPagesService } from './cms-pages.service';

@Module({
  imports: [AuthModule],
  controllers: [CmsPagesController, PublicCmsPagesController],
  providers: [CmsPagesService],
  exports: [CmsPagesService],
})
export class CmsModule {}
