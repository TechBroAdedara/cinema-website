import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SignMediaUploadDto {
  @ApiProperty({ enum: ['movies', 'banners', 'pages', 'general'], example: 'movies' })
  folder!: 'movies' | 'banners' | 'pages' | 'general';

  @ApiProperty({ enum: ['image', 'video'], example: 'image' })
  resourceType!: 'image' | 'video';

  @ApiPropertyOptional({ example: 'summer-blockbuster-poster' })
  publicId?: string;
}
