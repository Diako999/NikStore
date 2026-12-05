import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Tag, TagSchema } from './entities/tag.schema';
import { Product, ProductSchema } from '../product/entities/product.schema';
import { Blog, BlogSchema } from '../blog/entities/blog.schema';
import { TagService } from './tag.service';
import { TagController } from './tag.controller';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Tag.name, schema: TagSchema },
      { name: Product.name, schema: ProductSchema },
      { name: Blog.name, schema: BlogSchema },
    ]),
  ],
  controllers: [TagController],
  providers: [TagService],
  exports: [TagService],
})
export class TagModule {}
