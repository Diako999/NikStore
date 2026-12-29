import {
  IsString,
  IsOptional,
  IsBoolean,
  MaxLength,
  IsEmail,
  ValidateNested,
  IsArray,
  Matches,
  ValidateIf,
  IsIn,
} from 'class-validator';
import { Type } from 'class-transformer';

// Links entered here are rendered as href/src on the public site, so only a site path ("/uploads/x")
// or an https URL is accepted — never javascript:, data:, http: or protocol-relative "//host".
// Empty means "not set".
const SAFE_LINK = /^(\/(?!\/)\S*|https:\/\/\S+)$/;
const HTTPS_ONLY = /^https:\/\/\S+$/;
const LINK_MSG = 'لینک باید با https:// یا / شروع شود';
const HTTPS_MSG = 'لینک باید با https:// شروع شود';
const optionalLink = (o: Record<string, unknown>, key: string) => !!o[key];

// Telegram / Rubika *usernames* (no @, no URL) — the storefront builds the chat link.
class OrderContactDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  @Matches(/^[A-Za-z0-9_]*$/, { message: 'فقط حروف انگلیسی، عدد و _ مجاز است' })
  telegram?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  @Matches(/^[A-Za-z0-9_]*$/, { message: 'فقط حروف انگلیسی، عدد و _ مجاز است' })
  rubika?: string;
}

class SocialLinksDto {
  @ValidateIf((o: SocialLinksDto) => optionalLink(o as never, 'instagram'))
  @IsString()
  @Matches(HTTPS_ONLY, { message: HTTPS_MSG })
  instagram?: string;
  @ValidateIf((o: SocialLinksDto) => optionalLink(o as never, 'telegram'))
  @IsString()
  @Matches(HTTPS_ONLY, { message: HTTPS_MSG })
  telegram?: string;
  @ValidateIf((o: SocialLinksDto) => optionalLink(o as never, 'twitter'))
  @IsString()
  @Matches(HTTPS_ONLY, { message: HTTPS_MSG })
  twitter?: string;
  @ValidateIf((o: SocialLinksDto) => optionalLink(o as never, 'whatsapp'))
  @IsString()
  @Matches(HTTPS_ONLY, { message: HTTPS_MSG })
  whatsapp?: string;
  @ValidateIf((o: SocialLinksDto) => optionalLink(o as never, 'linkedin'))
  @IsString()
  @Matches(HTTPS_ONLY, { message: HTTPS_MSG })
  linkedin?: string;
  @ValidateIf((o: SocialLinksDto) => optionalLink(o as never, 'youtube'))
  @IsString()
  @Matches(HTTPS_ONLY, { message: HTTPS_MSG })
  youtube?: string;
}

class AddressDto {
  @IsString() @MaxLength(300) text: string;
  @ValidateIf((o: AddressDto) => optionalLink(o as never, 'mapsUrl'))
  @IsString()
  @MaxLength(300)
  @Matches(SAFE_LINK, { message: LINK_MSG })
  mapsUrl?: string;
}

class FooterLinkDto {
  @IsString() @MaxLength(60) label: string;
  @IsString()
  @MaxLength(200)
  @Matches(SAFE_LINK, { message: LINK_MSG })
  url: string;
}

const HEX_OR_EMPTY = /^(#[0-9A-Fa-f]{6})?$/;
const HEX_MSG = { message: 'رنگ باید فرمت hex معتبر داشته باشد (#RRGGBB)' };

class SmsSettingsDto {
  @IsOptional()
  @IsIn(['mock', 'kavenegar'])
  provider?: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  kavenegarApiKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  kavenegarSender?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  kavenegarOtpTemplate?: string;
}

class AnnouncementBarDto {
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsString() @MaxLength(200) text?: string;
  @IsOptional()
  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/, { message: 'رنگ باید hex باشد' })
  bgColor?: string;
  @IsOptional()
  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/, { message: 'رنگ باید hex باشد' })
  textColor?: string;
  @ValidateIf((o: AnnouncementBarDto) => optionalLink(o as never, 'link'))
  @IsString()
  @MaxLength(200)
  @Matches(SAFE_LINK, { message: LINK_MSG })
  link?: string;
}

class TrustItemDto {
  @IsOptional() @IsString() @MaxLength(10) icon?: string;
  @IsOptional() @IsString() @MaxLength(60) title?: string;
  @IsOptional() @IsString() @MaxLength(120) subtitle?: string;
  @IsOptional() @IsString() @MaxLength(20) bgColor?: string;
}

class ThemeDto {
  @IsOptional()
  @IsString()
  @MaxLength(30)
  preset?: string;

  @IsOptional()
  @IsString()
  @Matches(/^#[0-9A-Fa-f]{6}$/, {
    message: 'رنگ باید فرمت hex معتبر داشته باشد',
  })
  primaryColor?: string;

  @IsOptional()
  @IsIn(['light', 'dark', 'system'])
  defaultMode?: string;

  @IsOptional() @IsString() @Matches(HEX_OR_EMPTY, HEX_MSG) navbarBg?: string;
  @IsOptional()
  @IsString()
  @Matches(HEX_OR_EMPTY, HEX_MSG)
  navbarBorder?: string;
  @IsOptional() @IsString() @Matches(HEX_OR_EMPTY, HEX_MSG) footerBg?: string;
  @IsOptional() @IsString() @Matches(HEX_OR_EMPTY, HEX_MSG) footerText?: string;
  @IsOptional() @IsString() @Matches(HEX_OR_EMPTY, HEX_MSG) sidebarBg?: string;
  @IsOptional() @IsString() @Matches(HEX_OR_EMPTY, HEX_MSG) pageBg?: string;
  @IsOptional()
  @IsString()
  @Matches(HEX_OR_EMPTY, HEX_MSG)
  navbarBgDark?: string;
  @IsOptional()
  @IsString()
  @Matches(HEX_OR_EMPTY, HEX_MSG)
  navbarBorderDark?: string;
  @IsOptional()
  @IsString()
  @Matches(HEX_OR_EMPTY, HEX_MSG)
  footerBgDark?: string;
  @IsOptional()
  @IsString()
  @Matches(HEX_OR_EMPTY, HEX_MSG)
  footerTextDark?: string;
  @IsOptional()
  @IsString()
  @Matches(HEX_OR_EMPTY, HEX_MSG)
  sidebarBgDark?: string;
  @IsOptional() @IsString() @Matches(HEX_OR_EMPTY, HEX_MSG) pageBgDark?: string;
}

export class UpdateSettingsDto {
  // General
  @IsOptional() @IsString() @MaxLength(80) siteName?: string;
  @IsOptional() @IsString() @MaxLength(40) heroTitle?: string;
  @IsOptional() @IsString() @MaxLength(120) tagline?: string;
  @ValidateIf((o: UpdateSettingsDto) => optionalLink(o as never, 'logoUrl'))
  @IsString()
  @Matches(SAFE_LINK, { message: LINK_MSG })
  logoUrl?: string;
  @ValidateIf((o: UpdateSettingsDto) => optionalLink(o as never, 'faviconUrl'))
  @IsString()
  @Matches(SAFE_LINK, { message: LINK_MSG })
  faviconUrl?: string;

  // Homepage hero
  @ValidateIf((o: UpdateSettingsDto) =>
    optionalLink(o as never, 'heroImageDark'),
  )
  @IsString()
  @Matches(SAFE_LINK, { message: LINK_MSG })
  heroImageDark?: string;
  @ValidateIf((o: UpdateSettingsDto) =>
    optionalLink(o as never, 'heroImageLight'),
  )
  @IsString()
  @Matches(SAFE_LINK, { message: LINK_MSG })
  heroImageLight?: string;

  // SEO
  @IsOptional() @IsString() @MaxLength(160) description?: string;
  @IsOptional() @IsString() @MaxLength(250) keywords?: string;
  @ValidateIf((o: UpdateSettingsDto) => optionalLink(o as never, 'ogImage'))
  @IsString()
  @Matches(SAFE_LINK, { message: LINK_MSG })
  ogImage?: string;

  // Social
  @IsOptional()
  @ValidateNested()
  @Type(() => SocialLinksDto)
  social?: SocialLinksDto;

  // Footer
  @IsOptional() @IsString() @MaxLength(120) footerTagline?: string;
  @IsOptional() @IsString() @MaxLength(120) footerCopyright?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FooterLinkDto)
  footerLinks?: FooterLinkDto[];

  // Contact
  @IsOptional() @IsString() @MaxLength(20) phone?: string;
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @MaxLength(20, { each: true })
  mobiles?: string[];
  // The admin form always sends the field; empty means "no public email", not "invalid email".
  @ValidateIf((o: UpdateSettingsDto) => !!o.email)
  @IsEmail({}, { message: 'ایمیل معتبر نیست' })
  email?: string;
  @IsOptional() @IsString() @MaxLength(200) address?: string;
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AddressDto)
  addresses?: AddressDto[];

  // Theme
  @IsOptional()
  @ValidateNested()
  @Type(() => ThemeDto)
  theme?: ThemeDto;

  // Allow brand-new accounts to be created (OTP login for new phone numbers)
  @IsOptional()
  @IsBoolean()
  registrationEnabled?: boolean;

  // Where customers are sent to pay after ordering (manual, via chat with the shop)
  @IsOptional()
  @ValidateNested()
  @Type(() => OrderContactDto)
  orderContact?: OrderContactDto;

  // SMS
  @IsOptional()
  @ValidateNested()
  @Type(() => SmsSettingsDto)
  sms?: SmsSettingsDto;

  // Trust badges
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TrustItemDto)
  trustItems?: TrustItemDto[];

  // Announcement bar
  @IsOptional()
  @ValidateNested()
  @Type(() => AnnouncementBarDto)
  announcementBar?: AnnouncementBarDto;
}
