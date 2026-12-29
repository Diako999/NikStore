import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

/**
 * Receipt image of an order's payment. Must be a file the admin just uploaded to the
 * `receipts` folder (so it can never point at an arbitrary URL); an empty string removes it.
 */
export class SetReceiptDto {
  @IsOptional()
  @IsString()
  @MaxLength(300)
  @Matches(/^(\/uploads\/receipts\/[A-Za-z0-9._-]+)?$/, {
    message: 'آدرس رسید نامعتبر است',
  })
  receiptUrl?: string;
}
