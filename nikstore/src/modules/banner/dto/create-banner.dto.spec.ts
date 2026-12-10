import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateBannerDto } from './create-banner.dto';

const errorsFor = async (ctaLink: string | undefined) =>
  validate(plainToInstance(CreateBannerDto, { title: 't', ctaLink }));

describe('CreateBannerDto.ctaLink', () => {
  it.each([
    '/products',
    '/category/men?x=1',
    'https://example.com/a',
    undefined,
    // what every banner without a link stores — rejecting it made those banners unsaveable
    '',
  ])('accepts %s', async (link) => {
    expect(await errorsFor(link)).toHaveLength(0);
  });

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'data:text/html,<script>',
    '//evil.example.com',
    'http://insecure.example.com',
    'products',
    '/a b',
  ])('rejects %s', async (link) => {
    const errs = await errorsFor(link);
    expect(errs.some((e) => e.property === 'ctaLink')).toBe(true);
  });
});
