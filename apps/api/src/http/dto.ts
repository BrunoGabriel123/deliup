import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class RegisterDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(1)
  password!: string;
}

export class RefreshDto {
  @IsOptional()
  @IsString()
  refreshToken?: string;
}

export class EmailDto {
  @IsEmail()
  email!: string;
}

export class ResetPasswordDto {
  @IsString()
  @MinLength(10)
  token!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}

export class TokenDto {
  @IsString()
  @MinLength(10)
  token!: string;
}

export class PasswordChangeDto {
  @IsString()
  @MinLength(1)
  currentPassword!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}

export class ProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;
}

export class AddressDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  label?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(160)
  street!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(20)
  number!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  complement?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  neighborhood!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(80)
  city!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(2)
  state!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(9)
  postalCode!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  reference?: string;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;
}

export class ModifierDto {
  @IsOptional()
  @IsString()
  groupId?: string;

  @IsString()
  optionId!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  quantity?: number;
}

export class ItemDto {
  @IsString()
  productId!: string;

  @IsInt()
  @Min(1)
  quantity!: number;

  @IsOptional()
  @IsString()
  @MaxLength(280)
  note?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ModifierDto)
  modifiers?: ModifierDto[];
}

export class CartItemDto {
  @IsString()
  restaurantId!: string;

  @ValidateNested()
  @Type(() => ItemDto)
  item!: ItemDto;

  @IsOptional()
  @IsBoolean()
  replaceCart?: boolean;
}

export class MergeCartDto {
  @IsString()
  restaurantId!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ItemDto)
  items!: ItemDto[];
}

export class QuoteDto {
  @IsOptional()
  @IsString()
  restaurantId?: string;

  @IsOptional()
  @IsString()
  fulfillment?: string;

  @IsOptional()
  @IsString()
  fulfillmentMode?: string;

  @IsOptional()
  @IsString()
  addressId?: string | null;

  @IsOptional()
  @IsString()
  couponCode?: string | null;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ItemDto)
  items?: ItemDto[];

  @IsOptional()
  @IsString()
  paymentMethod?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => PaymentDto)
  payment?: PaymentDto;
}

export class PaymentDto {
  @IsOptional()
  @IsString()
  method?: string;

  @IsOptional()
  @IsIn(['APPROVED', 'DECLINED', 'PENDING', 'approved', 'declined', 'pending'])
  outcome?: string;
}

export class RestaurantDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsString()
  slug!: string;

  @IsString()
  street!: string;

  @IsString()
  number!: string;

  @IsString()
  neighborhood!: string;

  @IsString()
  city!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(2)
  state!: string;

  @IsString()
  postalCode!: string;

  @IsOptional()
  @IsString()
  phone?: string;
}

export class ProductDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsInt()
  @Min(0)
  priceCents!: number;

  @IsString()
  categoryId!: string;

  @IsBoolean()
  available!: boolean;
}

export class AvailabilityDto {
  @IsBoolean()
  available!: boolean;
}

export class CouponDto {
  @IsString()
  @MinLength(2)
  code!: string;

  @IsIn(['percent', 'fixed'])
  type!: 'percent' | 'fixed';

  @IsInt()
  @Min(1)
  value!: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class ReviewDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;
}

export class StatusDto {
  @IsString()
  status!: string;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  prepMinutes?: number;
}
