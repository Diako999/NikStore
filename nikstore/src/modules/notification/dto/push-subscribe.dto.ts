import { Type } from 'class-transformer';
import {
  IsNotEmptyObject,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

class PushKeysDto {
  @IsString()
  @MaxLength(256)
  p256dh: string;

  @IsString()
  @MaxLength(256)
  auth: string;
}

// The browser's PushSubscription.toJSON(). Only real push services (https) are accepted so a
// subscription can never make the server call an arbitrary address.
export class PushSubscribeDto {
  @IsString()
  @MaxLength(1024)
  @Matches(/^https:\/\//, { message: 'endpoint must be an https URL' })
  endpoint: string;

  @IsNotEmptyObject()
  @ValidateNested()
  @Type(() => PushKeysDto)
  keys: PushKeysDto;
}

export class PushUnsubscribeDto {
  @IsString()
  @MaxLength(1024)
  endpoint: string;
}
