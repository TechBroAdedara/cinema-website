import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ShowtimePriceDto {
  @ApiProperty({ enum: ['STANDARD', 'VIP', 'PREMIUM', 'COUPLE'] })
  seatCategory!: 'STANDARD' | 'VIP' | 'PREMIUM' | 'COUPLE';

  @ApiProperty({ example: 500000 })
  amountMinor!: number;

  @ApiPropertyOptional({ example: 'NGN' })
  currency?: string;
}

export class CreateShowtimeDto {
  @ApiProperty({ example: '8b2a1c4e-7e19-4dea-99b7-8fcd2fbd3d2b' })
  movieId!: string;

  @ApiProperty({ example: '2f611e09-6d3a-4c7b-9d69-b9f46b7c6da0' })
  locationId!: string;

  @ApiProperty({ example: '5d2a3b1c-4e5f-4a6b-8c7d-9e0f1a2b3c4d' })
  screenId!: string;

  @ApiPropertyOptional({ example: '6c3b2a1d-5e4f-4d3c-8b2a-1c0d9e8f7a6b' })
  layoutVersionId?: string;

  @ApiProperty({ example: '2026-12-20T18:00:00.000Z' })
  startsAt!: string;

  @ApiPropertyOptional({ example: 15 })
  bufferBeforeMinutes?: number;

  @ApiPropertyOptional({ example: 15 })
  bufferAfterMinutes?: number;

  @ApiPropertyOptional({ type: [ShowtimePriceDto] })
  prices?: ShowtimePriceDto[];
}

export class UpdateShowtimeDto {
  @ApiPropertyOptional({ example: '2026-12-20T19:00:00.000Z' })
  startsAt?: string;

  @ApiPropertyOptional({ example: 10 })
  bufferBeforeMinutes?: number;

  @ApiPropertyOptional({ example: 10 })
  bufferAfterMinutes?: number;
}

export class ShowtimeStatusDto {
  @ApiProperty({ enum: ['SCHEDULED', 'ONGOING', 'COMPLETED'] })
  status!: 'SCHEDULED' | 'ONGOING' | 'COMPLETED';
}

export class CancelShowtimeDto {
  @ApiProperty({ example: 'Power outage' })
  reason!: string;
}

export class SetShowtimePricesDto {
  @ApiProperty({ type: [ShowtimePriceDto] })
  prices!: ShowtimePriceDto[];
}
