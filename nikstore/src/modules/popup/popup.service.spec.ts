import { Test } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { BadRequestException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PopupService } from './popup.service';
import { Popup } from './entities/popup.schema';
import { CreatePopupDto } from './dto/create-popup.dto';

describe('PopupService.create', () => {
  const create = jest.fn();
  let service: PopupService;
  beforeEach(async () => {
    create.mockReset().mockResolvedValue({ toObject: () => ({ _id: '1' }) });
    const m = await Test.createTestingModule({
      providers: [
        PopupService,
        { provide: getModelToken(Popup.name), useValue: { create } },
      ],
    }).compile();
    service = m.get(PopupService);
  });

  it('rejects an empty popup (it used to be saved and shown as a blank dialog)', async () => {
    await expect(
      service.create({
        title: ' ',
        description: '',
        imageUrl: '',
      }),
    ).rejects.toThrow(BadRequestException);
    await expect(service.create({})).rejects.toThrow(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });

  it.each([
    { title: 'x' },
    { description: 'x' },
    { imageUrl: '/uploads/a.webp' },
  ])('accepts %o', async (dto) => {
    await expect(service.create(dto as CreatePopupDto)).resolves.toBeDefined();
  });
});

describe('CreatePopupDto.buttonLink', () => {
  const bad = (buttonLink: unknown) =>
    validate(plainToInstance(CreatePopupDto, { title: 't', buttonLink })).then(
      (e) => e.some((x) => x.property === 'buttonLink'),
    );
  it.each(['', undefined, '/products', 'https://x.ir/a'])(
    'accepts %s',
    async (l) => expect(await bad(l)).toBe(false),
  );
  it.each(['javascript:alert(1)', '//evil.com', 'http://x.ir', 'products'])(
    'rejects %s',
    async (l) => expect(await bad(l)).toBe(true),
  );
});
