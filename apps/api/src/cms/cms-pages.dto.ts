import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateCmsPageDto {
  @ApiProperty({ example: 'about-us' })
  slug!: string;

  @ApiProperty({ example: 'About Heritage Cinema' })
  title!: string;

  @ApiPropertyOptional({ example: [{ type: 'paragraph', text: 'Welcome.' }] })
  body?: Record<string, unknown>[];

  @ApiPropertyOptional({ enum: ['DRAFT', 'PUBLISHED'] })
  status?: string;

  @ApiPropertyOptional({ example: 'About us | Heritage Cinema' })
  seoTitle?: string;

  @ApiPropertyOptional({ example: 'Learn about Heritage Cinema.' })
  seoDescription?: string;
}

export class UpdateCmsPageDto {
  @ApiPropertyOptional({ example: 'About Heritage Cinema' })
  title?: string;

  @ApiPropertyOptional({ example: [{ type: 'paragraph', text: 'Welcome.' }] })
  body?: Record<string, unknown>[];

  @ApiPropertyOptional({ enum: ['DRAFT', 'PUBLISHED'] })
  status?: string;
}

export class CmsPageStatusDto {
  @ApiProperty({ enum: ['DRAFT', 'PUBLISHED'] })
  status!: 'DRAFT' | 'PUBLISHED';
}
