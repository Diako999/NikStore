import { Type } from 'class-transformer';
import {
  IsNotEmptyObject,
  IsString,
  MaxLength,
  ValidateBy,
  ValidateNested,
} from 'class-validator';
import { isPushEndpoint } from '../push-endpoint';

class PushKeysDto {
  @IsString()
  @MaxLength(256)
  p256dh: string;

  @IsString()
  @MaxLength(256)
  auth: string;
}

// The browser's PushSubscription.toJSON(). Only the real browser push services are accepted (see
// push-endpoint.ts) so a subscription can never make the server call an arbitrary address.
export class PushSubscribeDto {
  @IsString()
  @MaxLength(1024)
  @ValidateBy({
    name: 'isPushEndpoint',
    validator: {
      validate: isPushEndpoint,
      defaultMessage: () => 'endpoint must be a browser push service URL',
    },
  })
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
