import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AppLoggerService } from '../../common/logger/app-logger.service';
import { HomeSectionController } from './home-section.controller';
import { HomeSectionService } from './home-section.service';
import { HomeSection, HomeSectionSchema } from './entities/home-section.schema';
import {
  SiteSettings,
  SiteSettingsSchema,
} from '../settings/entities/site-settings.schema';
import { ProductModule } from '../product/product.module';

@Module({
  imports: [
    // ProductModule re-exports the Category and Brand models used by the service.
    MongooseModule.forFeature([
      { name: HomeSection.name, schema: HomeSectionSchema },
      { name: SiteSettings.name, schema: SiteSettingsSchema },
    ]),
    ProductModule,
  ],
  controllers: [HomeSectionController],
  providers: [HomeSectionService, AppLoggerService],
})
export class HomeSectionModule {}
