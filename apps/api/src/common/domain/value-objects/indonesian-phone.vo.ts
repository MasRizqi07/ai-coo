import { BadRequestException } from '@nestjs/common';
import { ValueObject } from '../value-object';

export interface IndonesianPhoneProps {
  value: string;
}

export class IndonesianPhone extends ValueObject<IndonesianPhoneProps> {
  private constructor(props: IndonesianPhoneProps) {
    super(props);
  }

  public static create(phone: string): IndonesianPhone {
    const cleaned = phone.replace(/\D/g, '');

    if (!cleaned.startsWith('62') && !cleaned.startsWith('08')) {
      throw new BadRequestException('Nomor HP Indonesia harus diawali 08 atau 62');
    }

    if (cleaned.length < 10 || cleaned.length > 14) {
      throw new BadRequestException('Panjang nomor HP Indonesia harus antara 10 hingga 14 digit');
    }

    const standardized = cleaned.startsWith('0') ? '62' + cleaned.substring(1) : cleaned;
    return new IndonesianPhone({ value: standardized });
  }

  public get value(): string {
    return this.props.value;
  }
}
