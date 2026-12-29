import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { SetReceiptDto } from './set-receipt.dto';

const errorsFor = (receiptUrl: unknown) =>
  validate(plainToInstance(SetReceiptDto, { receiptUrl }));

describe('SetReceiptDto.receiptUrl', () => {
  it.each(['/uploads/receipts/3f2a-91.webp', ''])('accepts %p', async (v) => {
    expect(await errorsFor(v)).toHaveLength(0);
  });

  it.each([
    'https://evil.example.com/x.png',
    '/uploads/products/a.webp',
    '/uploads/receipts/../products/a.webp',
    '//evil.example.com/uploads/receipts/a.webp',
    'javascript:alert(1)',
  ])('rejects %p', async (v) => {
    expect(await errorsFor(v)).not.toHaveLength(0);
  });
});
