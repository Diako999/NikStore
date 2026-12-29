import { PartialType } from '@nestjs/mapped-types';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  HOME_BLOCK_TYPES,
  HOME_SECTION_LAYOUTS,
  HOME_SECTION_SOURCES,
} from '../entities/home-section.schema';
import type {
  HomeBlockType,
  HomeSectionLayout,
  HomeSectionSource,
} from '../entities/home-section.schema';

export class CreateHomeSectionDto {
  @IsIn(HOME_BLOCK_TYPES)
  type: HomeBlockType;

  // Required for product sections (checked in the service); optional heading otherwise.
  @IsOptional()
  @IsString()
  @MaxLength(60)
  title?: string;

  @IsOptional()
  @IsIn(HOME_SECTION_SOURCES)
  source?: HomeSectionSource;

  @ValidateIf((o: CreateHomeSectionDto) => o.source === 'category')
  @IsMongoId({ message: 'دسته‌بندی را انتخاب کنید' })
  categoryId?: string;

  @ValidateIf((o: CreateHomeSectionDto) => o.source === 'brand')
  @IsMongoId({ message: 'برند را انتخاب کنید' })
  brandId?: string;

  @IsOptional()
  @IsIn(HOME_SECTION_LAYOUTS)
  layout?: HomeSectionLayout;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2)
  @Max(12)
  limit?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateHomeSectionDto extends PartialType(CreateHomeSectionDto) {}

export class ReorderHomeSectionsDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsMongoId({ each: true })
  ids: string[];
}
