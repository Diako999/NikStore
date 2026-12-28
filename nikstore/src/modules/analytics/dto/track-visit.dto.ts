import { Matches } from 'class-validator';

export class TrackVisitDto {
  /** Random anonymous id the browser generated for itself (no personal data). */
  @Matches(/^[A-Za-z0-9-]{16,64}$/, {
    message: 'شناسه بازدیدکننده نامعتبر است',
  })
  vid: string;
}
