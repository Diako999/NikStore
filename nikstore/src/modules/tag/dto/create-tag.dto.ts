import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateTagDto {
  @IsString()
  @IsNotEmpty({ message: 'نام برچسب را وارد کنید' })
  @MaxLength(40, { message: 'نام برچسب نباید بیشتر از ۴۰ کاراکتر باشد' })
  name: string;
}
