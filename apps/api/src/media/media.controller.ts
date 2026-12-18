import type { SignMediaUploadInput } from '@cinema/shared-types';
import { signMediaUploadSchema } from '@cinema/validation';
import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionGuard } from '../auth/permission.guard';
import { Permissions } from '../common/permissions.decorator';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { SignMediaUploadDto } from './media.dto';
import { MediaService } from './media.service';

@ApiTags('media')
@ApiBearerAuth()
@Controller('media')
@UseGuards(JwtAuthGuard, PermissionGuard)
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Post('sign')
  @HttpCode(200)
  @ApiOperation({ summary: 'Sign a direct Cloudinary upload' })
  @ApiBody({ type: SignMediaUploadDto })
  @Permissions('media.sign')
  sign(@Body(new ZodValidationPipe(signMediaUploadSchema)) body: SignMediaUploadInput) {
    return this.mediaService.signUpload(body);
  }
}
