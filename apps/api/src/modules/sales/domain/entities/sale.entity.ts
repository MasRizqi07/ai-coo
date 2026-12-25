import { Entity } from '../../../../common/domain/entity';
import { SaleItem } from './sale-item.entity';
import {
  KasbonPaymentRecord,
  PaymentMethod,
  PaymentStatus,
  SaleStatus,
} from '@ai-coo/shared-types';

export interface SaleProps {
  companyId: string;
  customerId: string | null;
  shiftId?: string | null;
  cashierId?: string | null;
  cashierName?: string | null;
  receiptNumber?: string | null;
  subtotalAmount?: number | null;
  discountAmount?: number;
  taxAmount?: number;
  amount: number;
  paymentMethod?: PaymentMethod;
  status?: SaleStatus;
  paymentStatus?: PaymentStatus;
  paidAmount?: number | null;
  changeAmount?: number | null;
  dueDate?: Date | null;
  voidedAt?: Date | null;
  voidReason?: string | null;
  notes?: string | null;
  items: SaleItem[];
  date?: Date;
  createdAt?: Date;
  customer?: { id: string; name: string; phone?: string | null } | null;
  kasbonPayments?: KasbonPaymentRecord[];
}

export class Sale extends Entity<SaleProps> {
  private constructor(props: SaleProps, id?: string) {
    super(props, id);
  }

  public static create(props: SaleProps, id?: string): Sale {
    if (!props.companyId) {
      throw new Error('Sale must belong to a company (tenant)');
    }
    if (props.amount < 0) {
      throw new Error('Sale amount cannot be negative');
    }
    const method = props.paymentMethod ?? PaymentMethod.CASH;
    return new Sale(
      {
        ...props,
        discountAmount: props.discountAmount ?? 0,
        taxAmount: props.taxAmount ?? 0,
        paymentMethod: method,
        status: props.status ?? SaleStatus.COMPLETED,
        paymentStatus:
          props.paymentStatus ??
          (method === PaymentMethod.KASBON ? PaymentStatus.UNPAID : PaymentStatus.PAID),
        date: props.date ?? new Date(),
        createdAt: props.createdAt ?? new Date(),
      },
      id,
    );
  }

  public get companyId(): string {
    return this.props.companyId;
  }

  public get customerId(): string | null {
    return this.props.customerId;
  }

  public get shiftId(): string | null | undefined {
    return this.props.shiftId;
  }

  public get cashierId(): string | null | undefined {
    return this.props.cashierId;
  }

  public get cashierName(): string | null | undefined {
    return this.props.cashierName;
  }

  public get receiptNumber(): string | null | undefined {
    return this.props.receiptNumber;
  }

  public get subtotalAmount(): number | null | undefined {
    return this.props.subtotalAmount;
  }

  public get discountAmount(): number {
    return this.props.discountAmount ?? 0;
  }

  public get taxAmount(): number {
    return this.props.taxAmount ?? 0;
  }

  public get amount(): number {
    return this.props.amount;
  }

  public get paymentMethod(): PaymentMethod {
    return this.props.paymentMethod ?? PaymentMethod.CASH;
  }

  public get status(): SaleStatus {
    return this.props.status ?? SaleStatus.COMPLETED;
  }

  public get paymentStatus(): PaymentStatus {
    return this.props.paymentStatus ?? PaymentStatus.PAID;
  }

  public get paidAmount(): number | null | undefined {
    return this.props.paidAmount;
  }

  public get changeAmount(): number | null | undefined {
    return this.props.changeAmount;
  }

  public get dueDate(): Date | null | undefined {
    return this.props.dueDate;
  }

  public get voidedAt(): Date | null | undefined {
    return this.props.voidedAt;
  }

  public get voidReason(): string | null | undefined {
    return this.props.voidReason;
  }

  public get notes(): string | null | undefined {
    return this.props.notes;
  }

  public get items(): SaleItem[] {
    return this.props.items;
  }

  public get date(): Date {
    return this.props.date || new Date();
  }

  public get kasbonPayments(): KasbonPaymentRecord[] {
    return this.props.kasbonPayments || [];
  }
}
