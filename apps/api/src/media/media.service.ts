import { createHash } from 'node:crypto';
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { MediaSignature, SignMediaUploadInput } from '@cinema/shared-types';

@Injectable()
export class MediaService {
  constructor(private readonly config: ConfigService) {}

  signUpload(input: SignMediaUploadInput): MediaSignature {
    const cloudName = this.config.get<string>('cms.cloudName');
    const apiKey = this.config.get<string>('cms.apiKey');
    const apiSecret = this.config.get<string>('cms.apiSecret');
    if (!cloudName || !apiKey || !apiSecret) {
      throw new ServiceUnavailableException({
        code: 'MEDIA_NOT_CONFIGURED',
        message: 'Media uploads are not configured',
      });
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `heritage-cinema/${input.folder}`;
    const params: Record<string, string | number> = { folder, timestamp };
    if (input.publicId) {
      params.publicId = input.publicId;
    }

    const signature = Object.keys(params)
      .sort()
      .map((key) => `${key}=${params[key]}`)
      .join('&');
    const signedHash = createHash('sha1').update(`${signature}${apiSecret}`).digest('hex');

    return {
      cloudName,
      apiKey,
      timestamp,
      folder,
      resourceType: input.resourceType,
      ...(input.publicId ? { publicId: input.publicId } : {}),
      signature: signedHash,
    };
  }
}
