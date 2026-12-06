/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call */
import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { normalizeTagName, splitTagNames, TagService } from './tag.service';
import { Tag } from './entities/tag.schema';
import { Product } from '../product/entities/product.schema';
import { Blog } from '../blog/entities/blog.schema';

const leanOf = (v: unknown) => ({
  lean: jest.fn().mockResolvedValue(v),
  select: jest.fn().mockReturnThis(),
});

describe('normalizeTagName', () => {
  it('trims and collapses inner whitespace', () => {
    expect(normalizeTagName('  مد   زنانه ')).toBe('مد زنانه');
    expect(normalizeTagName(undefined as never)).toBe('');
  });
});

describe('splitTagNames', () => {
  it('splits old comma-joined tags (Persian or ASCII commas) into separate clean tags', () => {
    expect(splitTagNames('پیراهن، پیراهن پشمی ,  زرشکی')).toEqual([
      'پیراهن',
      'پیراهن پشمی',
      'زرشکی',
    ]);
    expect(splitTagNames('تک')).toEqual(['تک']);
    expect(splitTagNames('')).toEqual([]);
  });
});

describe('TagService', () => {
  let service: TagService;
  let tagModel: any;
  let productModel: any;
  let blogModel: any;

  beforeEach(async () => {
    tagModel = {
      find: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn(),
      findByIdAndDelete: jest.fn(),
      insertMany: jest.fn().mockResolvedValue([]),
    };
    productModel = { distinct: jest.fn().mockResolvedValue([]) };
    blogModel = { distinct: jest.fn().mockResolvedValue([]) };
    const moduleRef = await Test.createTestingModule({
      providers: [
        TagService,
        { provide: getModelToken(Tag.name), useValue: tagModel },
        { provide: getModelToken(Product.name), useValue: productModel },
        { provide: getModelToken(Blog.name), useValue: blogModel },
      ],
    }).compile();
    service = moduleRef.get(TagService);
  });

  describe('create', () => {
    it('saves a new tag with a cleaned-up name', async () => {
      tagModel.findOne.mockReturnValue(leanOf(null));
      tagModel.create.mockResolvedValue({
        toObject: () => ({ _id: '1', name: 'مد زنانه' }),
      });
      await expect(service.create('  مد   زنانه ')).resolves.toEqual({
        _id: '1',
        name: 'مد زنانه',
      });
      expect(tagModel.create).toHaveBeenCalledWith({ name: 'مد زنانه' });
    });

    it('saving an existing name returns it instead of failing', async () => {
      tagModel.findOne.mockReturnValue(leanOf({ _id: '9', name: 'پاییزه' }));
      await expect(service.create('پاییزه')).resolves.toEqual({
        _id: '9',
        name: 'پاییزه',
      });
      expect(tagModel.create).not.toHaveBeenCalled();
    });

    it('survives a parallel create that wins the unique index', async () => {
      tagModel.findOne
        .mockReturnValueOnce(leanOf(null))
        .mockReturnValueOnce(leanOf({ _id: '2', name: 'تخفیف' }));
      tagModel.create.mockRejectedValue({ code: 11000 });
      await expect(service.create('تخفیف')).resolves.toMatchObject({
        _id: '2',
      });
    });
  });

  it('remove throws NotFound for an unknown id', async () => {
    tagModel.findByIdAndDelete.mockResolvedValue(null);
    await expect(service.remove('x')).rejects.toThrow(NotFoundException);
  });

  describe('syncFromContent', () => {
    it('adds only the tags that are used on products/posts but not saved yet', async () => {
      productModel.distinct.mockResolvedValue(['پاییزه', ' مد ', '']);
      blogModel.distinct.mockResolvedValue(['مد', 'استایل']);
      tagModel.find.mockReturnValue(leanOf([{ name: 'مد' }]));
      const res = await service.syncFromContent();
      const inserted = (
        tagModel.insertMany.mock.calls[0][0] as { name: string }[]
      )
        .map((t) => t.name)
        .sort();
      expect(inserted).toEqual(['استایل', 'پاییزه'].sort());
      expect(res).toEqual({ added: 2, total: 3 });
    });

    it('splits tags that were saved as one comma-joined string', async () => {
      productModel.distinct.mockResolvedValue(['مد، پاییزه، مد']);
      tagModel.find.mockReturnValue(leanOf([]));
      await service.syncFromContent();
      const inserted = (
        tagModel.insertMany.mock.calls[0][0] as { name: string }[]
      ).map((t) => t.name);
      expect(inserted.sort()).toEqual(['مد', 'پاییزه'].sort());
    });

    it('does nothing when everything is already saved', async () => {
      productModel.distinct.mockResolvedValue(['مد']);
      tagModel.find.mockReturnValue(leanOf([{ name: 'مد' }]));
      await expect(service.syncFromContent()).resolves.toEqual({
        added: 0,
        total: 1,
      });
      expect(tagModel.insertMany).not.toHaveBeenCalled();
    });
  });
});
