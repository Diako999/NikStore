import {
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreatePopupDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  imageUrl?: string;

  @IsOptional()
  @IsString()
  buttonText?: string;

  // Empty is fine; otherwise a site path ("/products") or an https URL (no javascript:/data:/http:).
  @ValidateIf((o: CreatePopupDto) => !!o.buttonLink)
  @IsString()
  @Matches(/^(\/(?!\/)\S*|https:\/\/\S+)$/, {
    message: 'لینک دکمه باید با / (مثل /products) یا https:// شروع شود',
  })
  buttonLink?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(30)
  showDelay?: number;

  @IsOptional()
  @IsEnum(['session', 'day', 'week', 'always'])
  showOncePer?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  sortOrder?: number;
}
