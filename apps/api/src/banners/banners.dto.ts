import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateBannerDto {
  @ApiProperty({ example: 'Weekend premiere' })
  title!: string;

  @ApiProperty({ example: 'https://res.cloudinary.com/demo/image/upload/desktop.jpg' })
  desktopImageUrl!: string;

  @ApiPropertyOptional({ example: 'https://res.cloudinary.com/demo/image/upload/mobile.jpg' })
  mobileImageUrl?: string;

  @ApiPropertyOptional({ example: 'https://heritage.example/movies/summer' })
  linkUrl?: string;

  @ApiPropertyOptional({ example: '2f611e09-6d3a-4c7b-9d69-b9f46b7c6da0' })
  locationId?: string | null;

  @ApiPropertyOptional({ example: '2026-12-18T00:00:00.000Z' })
  startsAt?: string | null;

  @ApiPropertyOptional({ example: '2026-12-25T00:00:00.000Z' })
  endsAt?: string | null;

  @ApiPropertyOptional({ example: true })
  isActive?: boolean;

  @ApiPropertyOptional({ example: 1 })
  sortOrder?: number;
}

export class UpdateBannerDto {
  @ApiPropertyOptional({ example: 'Weekend premiere' })
  title?: string;

  @ApiPropertyOptional({ example: true })
  isActive?: boolean;

  @ApiPropertyOptional({ example: 1 })
  sortOrder?: number;
}
