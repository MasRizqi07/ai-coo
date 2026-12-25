export enum BusinessType {
  WARKOP = 'WARKOP',
  TOKO_BANGUNAN = 'TOKO_BANGUNAN',
  LAUNDRY = 'LAUNDRY',
  BENGKEL = 'BENGKEL',
  RETAIL = 'RETAIL',
  DISTRIBUTOR = 'DISTRIBUTOR',
  OTHER = 'OTHER',
}

export enum Role {
  OWNER = 'OWNER',
  STAFF = 'STAFF',
}

export enum InsightType {
  SALES = 'SALES',
  INVENTORY = 'INVENTORY',
  REVENUE = 'REVENUE',
  DAILY_BRIEF = 'DAILY_BRIEF',
}

export enum PaymentMethod {
  CASH = 'CASH',
  QRIS = 'QRIS',
  TRANSFER = 'TRANSFER',
  KASBON = 'KASBON',
}

export enum SaleStatus {
  COMPLETED = 'COMPLETED',
  VOIDED = 'VOIDED',
}

export enum PaymentStatus {
  PAID = 'PAID',
  UNPAID = 'UNPAID',
  PARTIAL = 'PARTIAL',
}

export enum ShiftStatus {
  OPEN = 'OPEN',
  CLOSED = 'CLOSED',
}

export enum InventoryMovementType {
  SALE = 'SALE',
  VOID_RESTORE = 'VOID_RESTORE',
  RESTOCK = 'RESTOCK',
  ADJUSTMENT = 'ADJUSTMENT',
  STOCK_OPNAME = 'STOCK_OPNAME',
}

export enum ExpenseCategory {
  BAHAN_BAKU = 'BAHAN_BAKU',
  OPERASIONAL = 'OPERASIONAL',
  GAJI = 'GAJI',
  UTILITAS = 'UTILITAS',
  LAINNYA = 'LAINNYA',
}

export enum ActionExecutionStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
  DISMISSED = 'DISMISSED',
}
