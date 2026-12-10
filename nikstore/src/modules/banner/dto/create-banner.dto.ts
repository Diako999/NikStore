import {
  IsString,
  IsOptional,
  IsBoolean,
  IsNumber,
  IsIn,
  MaxLength,
  Matches,
  ValidateIf,
} from 'class-validator';

export class CreateBannerDto {
  @IsString()
  @MaxLength(120)
  title: string;

  @IsOptional() @IsString() @MaxLength(80) eyebrow?: string;
  @IsOptional() @IsString() @MaxLength(200) subtitle?: string;
  @IsOptional() @IsString() @MaxLength(40) cta?: string;
  // A path on this site ("/products", not protocol-relative "//host") or an https URL.
  // Anything else (javascript:, data:, http:) would end up in a clickable link on the storefront.
  // Empty is fine: the storefront then sends the button to the product list.
  @ValidateIf((o: CreateBannerDto) => !!o.ctaLink)
  @IsString()
  @MaxLength(200)
  @Matches(/^(\/(?!\/)[^\s]*|https:\/\/[^\s]+)$/, {
    message: 'لینک دکمه باید با / (مثل /products) یا https:// شروع شود',
  })
  ctaLink?: string;

  @IsOptional() @IsString() @MaxLength(7) bgFrom?: string;
  @IsOptional() @IsString() @MaxLength(7) bgTo?: string;
  @IsOptional() @IsString() @MaxLength(7) accent?: string;

  @IsOptional() @IsString() imageUrl?: string;
  @IsOptional() @IsString() mobileImageUrl?: string;

  @IsOptional() @IsIn(['sale', 'new', 'season', 'none']) badgeType?: string;
  @IsOptional() @IsIn(['hero', 'promo']) type?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsNumber() sortOrder?: number;
}
