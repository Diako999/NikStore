import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateSettingsDto } from './update-settings.dto';

const errors = (body: object) =>
  validate(plainToInstance(UpdateSettingsDto, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });

describe('UpdateSettingsDto.email', () => {
  it('accepts an empty email (the admin form always sends the field)', async () => {
    expect(await errors({ siteName: 'نیک', email: '' })).toHaveLength(0);
  });

  it('accepts a missing email', async () => {
    expect(await errors({ siteName: 'نیک' })).toHaveLength(0);
  });

  it('accepts a valid email', async () => {
    expect(await errors({ email: 'shop@example.com' })).toHaveLength(0);
  });

  it('still rejects a malformed email', async () => {
    const errs = await errors({ email: 'not-an-email' });
    expect(errs.some((e) => e.property === 'email')).toBe(true);
  });
});

describe('UpdateSettingsDto links', () => {
  const bad = async (body: object, prop: string) =>
    (await errors(body)).some((e) => e.property === prop);

  it('accepts site paths, https URLs and empty values', async () => {
    expect(
      await errors({
        logoUrl: '/uploads/logos/x.webp',
        faviconUrl: '',
        ogImage: 'https://cdn.example.com/og.png',
        social: { instagram: 'https://instagram.com/nik', telegram: '' },
        announcementBar: { link: '/products' },
        addresses: [{ text: 'تهران', mapsUrl: 'https://maps.example.com/x' }],
        footerLinks: [{ label: 'قوانین', url: '/pages/terms' }],
      }),
    ).toHaveLength(0);
  });

  it.each([
    'javascript:alert(1)',
    'data:text/html,x',
    '//evil.com',
    'http://x.ir',
    'logo.png',
  ])('rejects logoUrl %s', async (v) => {
    expect(await bad({ logoUrl: v }, 'logoUrl')).toBe(true);
  });

  it('rejects an unsafe social link, announcement link and map link', async () => {
    expect(
      await bad({ social: { instagram: 'instagram.com/nik' } }, 'social'),
    ).toBe(true);
    expect(
      await bad(
        { announcementBar: { link: 'javascript:1' } },
        'announcementBar',
      ),
    ).toBe(true);
    expect(
      await bad(
        { addresses: [{ text: 'x', mapsUrl: 'http://m' }] },
        'addresses',
      ),
    ).toBe(true);
    expect(
      await bad(
        { footerLinks: [{ label: 'x', url: 'javascript:1' }] },
        'footerLinks',
      ),
    ).toBe(true);
  });
});

describe('UpdateSettingsDto sms.kavenegarApiKey', () => {
  const withKey = (kavenegarApiKey: string) =>
    errors({ sms: { kavenegarApiKey } });

  it('accepts a long real-world key (was capped at 64 characters)', async () => {
    expect(await withKey('a'.repeat(120))).toHaveLength(0);
    expect(await withKey('b'.repeat(512))).toHaveLength(0);
  });

  it('still rejects an absurdly long value', async () => {
    expect(await withKey('c'.repeat(513))).not.toHaveLength(0);
  });
});
