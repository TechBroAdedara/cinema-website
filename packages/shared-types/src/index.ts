export type {
  RegisterInput,
  LoginInput,
  ForgotPasswordInput,
  ResetPasswordInput,
  CreateLocationInput,
  UpdateLocationInput,
  SetLocationStatusInput,
  CreateScreenInput,
  UpdateScreenInput,
  SetScreenStatusInput,
  SeatDefinitionInput,
  CreateLayoutInput,
  UpdateSeatStatusInput,
  SeatQueryInput,
  AssignUserLocationInput,
  GrantRoleInput,
  PermissionOverrideInput,
  UserQueryInput,
  CreateMovieInput,
  UpdateMovieInput,
  SetMovieStatusInput,
  SetMovieFeaturedInput,
  MovieQueryInput,
  CreateGenreInput,
  UpdateGenreInput,
  CreateBannerInput,
  UpdateBannerInput,
  BannerQueryInput,
  CreateCmsPageInput,
  UpdateCmsPageInput,
  SetCmsPageStatusInput,
  CmsPageQueryInput,
  CreatePromotionInput,
  UpdatePromotionInput,
  SetPromotionStatusInput,
  PromotionQueryInput,
  ValidatePromotionInput,
  SignMediaUploadInput,
  ShowtimePriceInput,
  CreateShowtimeInput,
  UpdateShowtimeInput,
  ShowtimeQueryInput,
  PublicShowtimeQueryInput,
  SetShowtimeStatusInput,
  CancelShowtimeInput,
  SetShowtimePricesInput,
} from '@cinema/validation';

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: {
    requestId?: string;
    page?: number;
    limit?: number;
    total?: number;
  };
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown[];
    requestId?: string;
  };
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[];
  permissions: string[];
  locationIds: string[];
  locationPermissions: Record<string, string[]>;
  locationDeniedPermissions: Record<string, string[]>;
  isSuperAdmin: boolean;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface MediaSignature {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  resourceType: 'image' | 'video';
  publicId?: string;
  signature: string;
}

export interface PromotionValidationResult {
  valid: boolean;
  code?: string;
  promotionId?: string;
  name?: string;
  discountMinor: number;
  totalMinor: number;
  currency: string;
  reason?: string;
}
