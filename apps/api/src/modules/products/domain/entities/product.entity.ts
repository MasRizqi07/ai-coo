import { Entity } from '../../../../common/domain/entity';
import { Money } from '../../../../common/domain/value-objects/money.vo';

export interface ProductProps {
  companyId: string;
  name: string;
  sku?: string;
  barcode?: string;
  unit?: string;
  category?: string | null;
  price: Money;
  costPrice?: Money | null;
  stockQuantity: number;
  minStockLevel?: number;
  deletedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export class Product extends Entity<ProductProps> {
  private constructor(props: ProductProps, id?: string) {
    super(props, id);
  }

  public static create(props: ProductProps, id?: string): Product {
    if (!props.name || props.name.trim().length === 0) {
      throw new Error('Product name is required');
    }
    if (!props.companyId) {
      throw new Error('Product must belong to a company (tenant)');
    }
    if (props.stockQuantity < 0) {
      throw new Error('Product stock cannot be negative');
    }

    return new Product(
      {
        ...props,
        unit: props.unit?.trim() || 'pcs',
        category: props.category ?? 'Umum',
        minStockLevel: props.minStockLevel ?? 10,
        costPrice: props.costPrice ?? null,
        deletedAt: props.deletedAt ?? null,
        createdAt: props.createdAt ?? new Date(),
        updatedAt: props.updatedAt ?? new Date(),
      },
      id,
    );
  }

  public get companyId(): string {
    return this.props.companyId;
  }

  public get name(): string {
    return this.props.name;
  }

  public get sku(): string | undefined {
    return this.props.sku;
  }

  public get barcode(): string | undefined {
    return this.props.barcode;
  }

  public get unit(): string {
    return this.props.unit || 'pcs';
  }

  public get category(): string | null | undefined {
    return this.props.category;
  }

  public get stockQuantity(): number {
    return this.props.stockQuantity;
  }

  public get minStockLevel(): number {
    return this.props.minStockLevel ?? 10;
  }

  public get price(): Money {
    return this.props.price;
  }

  public get costPrice(): Money | null | undefined {
    return this.props.costPrice;
  }

  public get deletedAt(): Date | null | undefined {
    return this.props.deletedAt;
  }

  public updateDetails(changes: {
    name?: string;
    sku?: string;
    barcode?: string;
    unit?: string;
    category?: string;
    price?: Money;
    costPrice?: Money | null;
    minStockLevel?: number;
  }): void {
    if (changes.name !== undefined) {
      if (changes.name.trim().length === 0) {
        throw new Error('Product name is required');
      }
      this.props.name = changes.name.trim();
    }
    if (changes.sku !== undefined) {
      this.props.sku = changes.sku || undefined;
    }
    if (changes.barcode !== undefined) {
      this.props.barcode = changes.barcode || undefined;
    }
    if (changes.unit !== undefined) {
      this.props.unit = changes.unit.trim() || 'pcs';
    }
    if (changes.category !== undefined) {
      this.props.category = changes.category || 'Umum';
    }
    if (changes.price !== undefined) {
      this.props.price = changes.price;
    }
    if (changes.costPrice !== undefined) {
      this.props.costPrice = changes.costPrice;
    }
    if (changes.minStockLevel !== undefined) {
      this.props.minStockLevel = Math.max(1, changes.minStockLevel);
    }
    this.props.updatedAt = new Date();
  }

  public softDelete(): void {
    this.props.deletedAt = new Date();
    this.props.updatedAt = new Date();
  }

  public restock(quantity: number): void {
    if (quantity <= 0) {
      throw new Error('Restock quantity must be positive');
    }
    this.props.stockQuantity += quantity;
    this.props.updatedAt = new Date();
  }

  public consumeStock(quantity: number): void {
    if (quantity <= 0) {
      throw new Error('Consume quantity must be positive');
    }
    if (this.props.stockQuantity < quantity) {
      throw new Error('Insufficient stock');
    }
    this.props.stockQuantity -= quantity;
    this.props.updatedAt = new Date();
  }
}
