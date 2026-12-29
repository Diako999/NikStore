import { BadRequestException } from '@nestjs/common';
import { HomeSectionService } from './home-section.service';

/** Minimal stand-ins for the Mongoose models — only what the rules under test touch. */
function build(existingTypes: string[] = []) {
  const created: Record<string, unknown>[] = [];
  const sectionModel = {
    exists: jest.fn(({ type }: { type: string }) =>
      Promise.resolve(existingTypes.includes(type) ? { _id: 'x' } : null),
    ),
    countDocuments: jest.fn().mockResolvedValue(existingTypes.length),
    estimatedDocumentCount: jest.fn().mockResolvedValue(1),
    create: jest.fn((doc: Record<string, unknown>) => {
      created.push(doc);
      return Promise.resolve({ _id: 'new', toObject: () => doc });
    }),
  };
  // Settings already flagged as seeded, so no default sections are inserted.
  const settingsModel = {
    findOneAndUpdate: jest.fn().mockResolvedValue(null),
    exists: jest.fn().mockResolvedValue({ _id: 's' }),
  };
  const logger = { setContext: jest.fn(), log: jest.fn() };
  const service = new HomeSectionService(
    sectionModel as never,
    settingsModel as never,
    {} as never,
    {} as never,
    {} as never,
    logger as never,
  );
  return { service, sectionModel, created };
}

describe('HomeSectionService.create', () => {
  it('adds a product section for a category', async () => {
    const { service, created } = build();
    await service.create({
      type: 'products',
      title: ' کفش ',
      source: 'category',
      categoryId: '64b7f0f0f0f0f0f0f0f0f0f0',
    });
    expect(created[0]).toMatchObject({
      type: 'products',
      title: 'کفش',
      source: 'category',
    });
  });

  it('requires a title for product sections', async () => {
    const { service } = build();
    await expect(
      service.create({ type: 'products', title: '  ', source: 'newest' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('requires a category when the source is a category', async () => {
    const { service } = build();
    await expect(
      service.create({ type: 'products', title: 'x', source: 'category' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('allows each built-in block only once', async () => {
    const { service } = build(['brands']);
    await expect(service.create({ type: 'brands' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.create({ type: 'blog' })).resolves.toBeDefined();
  });
});
