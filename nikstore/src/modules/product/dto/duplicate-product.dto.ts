import { IsBoolean, IsOptional } from 'class-validator';

export class DuplicateProductDto {
  /** Start the copy with every variant's stock at 0 (the admin then enters the real quantities). */
  @IsOptional()
  @IsBoolean()
  resetStock?: boolean;
}
