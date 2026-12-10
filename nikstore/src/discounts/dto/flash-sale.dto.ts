import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsMongoId,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

/** The store's "special offer" (فروش ویژه): shown on the home page and applied to the picked items. */
export class FlashSaleDto {
  /** Off = not shown on the site and no discount applied. */
  @IsBoolean()
  isVisible: boolean;

  @IsString()
  @IsNotEmpty({ message: 'عنوان فروش ویژه را وارد کنید' })
  @MaxLength(100)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  subtitle?: string;

  @IsEnum(['percentage', 'fixed'])
  discountType: 'percentage' | 'fixed';

  @IsNumber()
  @Min(0)
  value: number;

  /** When the countdown ends and the discount stops; null = no end. */
  @IsOptional()
  @IsDateString()
  endDate?: string | null;

  @IsArray()
  @IsMongoId({ each: true })
  productIds: string[];

  @IsArray()
  @IsMongoId({ each: true })
  categoryIds: string[];
}

export class FlashSaleProductDto {
  @IsBoolean()
  included: boolean;
}
