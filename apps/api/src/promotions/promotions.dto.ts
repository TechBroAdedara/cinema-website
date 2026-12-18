import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePromotionDto {
  @ApiPropertyOptional({ example: 'SUMMER25' })
  code?: string;

  @ApiProperty({ example: 'Summer discount' })
  name!: string;

  @ApiProperty({ enum: ['PERCENTAGE', 'FIXED'] })
  type!: 'PERCENTAGE' | 'FIXED';

  @ApiProperty({ example: 2500, description: 'Basis points for percentage or minor units for fixed' })
  value!: number;

  @ApiPropertyOptional({ example: 'NGN' })
  currency?: string;

  @ApiProperty({ example: '2026-12-18T00:00:00.000Z' })
  startsAt!: string;

  @ApiProperty({ example: '2026-12-31T23:59:59.000Z' })
  endsAt!: string;

  @ApiPropertyOptional({ example: 100 })
  usageLimit?: number | null;

  @ApiPropertyOptional({ example: 500000 })
  minimumAmountMinor?: number;

  @ApiPropertyOptional({ enum: ['ALL', 'REGISTERED', 'GUEST'] })
  customerEligibility?: string;

  @ApiPropertyOptional({ example: false })
  stackable?: boolean;

  @ApiPropertyOptional({ example: 0 })
  priority?: number;

  @ApiPropertyOptional({ enum: ['DRAFT', 'ACTIVE', 'INACTIVE', 'EXPIRED', 'ARCHIVED'] })
  status?: string;

  @ApiPropertyOptional({ type: [String] })
  locationIds?: string[];

  @ApiPropertyOptional({ type: [String] })
  movieIds?: string[];

  @ApiPropertyOptional({ type: [String] })
  showtimeIds?: string[];
}

export class UpdatePromotionDto {
  @ApiPropertyOptional({ example: 'Summer discount' })
  name?: string;

  @ApiPropertyOptional({ example: 2500 })
  value?: number;

  @ApiPropertyOptional({ enum: ['DRAFT', 'ACTIVE', 'INACTIVE', 'EXPIRED', 'ARCHIVED'] })
  status?: string;
}

export class PromotionStatusDto {
  @ApiProperty({ enum: ['DRAFT', 'ACTIVE', 'INACTIVE', 'EXPIRED', 'ARCHIVED'] })
  status!: 'DRAFT' | 'ACTIVE' | 'INACTIVE' | 'EXPIRED' | 'ARCHIVED';
}

export class ValidatePromotionDto {
  @ApiProperty({ example: 'SUMMER25' })
  code!: string;

  @ApiProperty({ example: 500000 })
  amountMinor!: number;

  @ApiPropertyOptional({ example: 'NGN' })
  currency?: string;

  @ApiPropertyOptional({ example: '2f611e09-6d3a-4c7b-9d69-b9f46b7c6da0' })
  locationId?: string;

  @ApiPropertyOptional({ example: '8b2a1c4e-7e19-4dea-99b7-8fcd2fbd3d2b' })
  movieId?: string;

  @ApiPropertyOptional({ example: '6f3e2b1a-5c4d-4e3f-8a2b-1c0d9e8f7a6b' })
  showtimeId?: string;

  @ApiPropertyOptional({ enum: ['ALL', 'REGISTERED', 'GUEST'] })
  customerType?: string;
}
