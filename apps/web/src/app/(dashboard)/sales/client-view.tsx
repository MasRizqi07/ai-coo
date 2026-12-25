'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Clock,
  History,
  Minus,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { CashierShift, Customer, Product, Sale } from '@ai-coo/shared-types';
import { cn, formatCurrency } from '../../../lib/utils';
import { Button, buttonVariants } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Badge } from '../../../components/ui/Badge';
import { Drawer } from '../../../components/ui/Drawer';
import { EmptyState } from '../../../components/ui/EmptyState';
import { createSaleAction } from '../../actions/sales';
import { getCurrentShiftAction } from '../../actions/shifts';
import { PaymentConfirmationPayload, PaymentModal } from './components/PaymentModal';
import { ReceiptModal } from './components/ReceiptModal';
import { ShiftModal } from './components/ShiftModal';
import { QuickCustomerModal } from './components/QuickCustomerModal';
import { toast } from 'sonner';

interface CartItem {
  product: Product;
  quantity: number;
}

interface ParkedOrder {
  id: string;
  label: string;
  items: CartItem[];
  customerId: string;
  discount: string;
}

interface SalesClientViewProps {
  initialProducts: Product[];
  initialCustomers: Customer[];
  initialShift: CashierShift | null;
  storeName: string;
  storeAddress?: string | null;
  storePhone?: string | null;
  receiptFooter?: string | null;
  taxRatePct: number;
  cashierName: string;
}

export default function SalesClientView({
  initialProducts,
  initialCustomers,
  initialShift,
  storeName,
  storeAddress,
  storePhone,
  receiptFooter,
  taxRatePct,
  cashierName,
}: SalesClientViewProps) {
  const [products, setProducts] = React.useState<Product[]>(initialProducts);
  const [customers, setCustomers] = React.useState<Customer[]>(initialCustomers);
  const [currentShift, setCurrentShift] = React.useState<CashierShift | null>(initialShift);
  const [search, setSearch] = React.useState('');
  const [selectedCategory, setSelectedCategory] = React.useState('Semua');
  const [cart, setCart] = React.useState<CartItem[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = React.useState('');
  const [discountInput, setDiscountInput] = React.useState('');
  const [parkedOrders, setParkedOrders] = React.useState<ParkedOrder[]>([]);

  const [paymentOpen, setPaymentOpen] = React.useState(false);
  const [receiptSale, setReceiptSale] = React.useState<Sale | null>(null);
  const [shiftModalOpen, setShiftModalOpen] = React.useState(false);
  const [quickCustomerOpen, setQuickCustomerOpen] = React.useState(false);
  const [mobileCartOpen, setMobileCartOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  const searchInputRef = React.useRef<HTMLInputElement>(null);

  const categories = React.useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      set.add(p.category || 'Umum');
    }
    return ['Semua', ...Array.from(set).sort()];
  }, [products]);

  const filteredProducts = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const cat = p.category || 'Umum';
      const matchesCat = selectedCategory === 'Semua' || cat === selectedCategory;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        (p.barcode && p.barcode.toLowerCase().includes(q));
      return matchesCat && matchesQuery;
    });
  }, [products, search, selectedCategory]);

  const subtotal = React.useMemo(
    () => cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cart],
  );
  const discountAmount = Math.min(subtotal, Math.max(0, Number(discountInput) || 0));
  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const taxAmount = taxRatePct > 0 ? Math.round((afterDiscount * taxRatePct) / 100) : 0;
  const totalAmount = afterDiscount + taxAmount;
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  const selectedCustomer = React.useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId],
  );

  const addToCart = React.useCallback((product: Product) => {
    if (product.stockQuantity <= 0) {
      toast.error(`Stok ${product.name} sedang habis.`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stockQuantity) {
          toast.warning(`Maksimal stok tersedia untuk ${product.name}: ${product.stockQuantity}.`);
          return prev;
        }
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  }, []);

  const updateQty = React.useCallback((productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id !== productId) return item;
          const next = item.quantity + delta;
          if (next > item.product.stockQuantity) {
            toast.warning(`Stok ${item.product.name} hanya tersisa ${item.product.stockQuantity}.`);
            return item;
          }
          return { ...item, quantity: next };
        })
        .filter((item) => item.quantity > 0),
    );
  }, []);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (cart.length > 0 && !paymentOpen && !shiftModalOpen && !quickCustomerOpen) {
          e.preventDefault();
          setPaymentOpen(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cart.length, paymentOpen, shiftModalOpen, quickCustomerOpen]);

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter') return;
    const code = search.trim().toLowerCase();
    if (!code) return;
    const exactMatch = products.find(
      (p) =>
        (p.barcode && p.barcode.toLowerCase() === code) ||
        (p.sku && p.sku.toLowerCase() === code),
    );
    if (exactMatch) {
      e.preventDefault();
      addToCart(exactMatch);
      setSearch('');
      toast.success(`${exactMatch.name} masuk keranjang.`);
    }
  }

  function handleParkOrder() {
    if (cart.length === 0) return;
    const label = selectedCustomer?.name || `Pesanan #${parkedOrders.length + 1}`;
    setParkedOrders((prev) => [
      ...prev,
      {
        id: `${Date.now()}`,
        label,
        items: cart,
        customerId: selectedCustomerId,
        discount: discountInput,
      },
    ]);
    setCart([]);
    setSelectedCustomerId('');
    setDiscountInput('');
    toast.success(`Pesanan "${label}" ditahan sementara.`);
  }

  function handleResumeOrder(orderId: string) {
    const order = parkedOrders.find((o) => o.id === orderId);
    if (!order) return;
    setCart(order.items);
    setSelectedCustomerId(order.customerId);
    setDiscountInput(order.discount);
    setParkedOrders((prev) => prev.filter((o) => o.id !== orderId));
  }

  async function handleConfirmPayment(payload: PaymentConfirmationPayload) {
    setSubmitting(true);
    const fd = new FormData();
    if (selectedCustomerId) fd.append('customerId', selectedCustomerId);
    fd.append('paymentMethod', payload.paymentMethod);
    fd.append('paidAmount', String(payload.paidAmount));
    if (discountAmount > 0) fd.append('discountAmount', String(discountAmount));
    if (payload.dueDate) fd.append('dueDate', payload.dueDate);
    if (payload.notes) fd.append('notes', payload.notes);

    const res = await createSaleAction(
      fd,
      cart.map((item) => ({ productId: item.product.id, quantity: item.quantity })),
    );
    setSubmitting(false);

    if (!res.success || !res.sale) {
      toast.error(res.error || 'Transaksi gagal diproses.');
      return;
    }

    const soldMap = new Map(cart.map((c) => [c.product.id, c.quantity]));
    setProducts((prev) =>
      prev.map((p) => {
        const sold = soldMap.get(p.id);
        return sold ? { ...p, stockQuantity: Math.max(0, p.stockQuantity - sold) } : p;
      }),
    );

    setCart([]);
    setSelectedCustomerId('');
    setDiscountInput('');
    setPaymentOpen(false);
    setMobileCartOpen(false);
    setReceiptSale(res.sale);
    toast.success('Transaksi berhasil disimpan.');

    const shiftRes = await getCurrentShiftAction();
    if (shiftRes.success) {
      setCurrentShift(shiftRes.shift);
    }
  }

  const cartPanelContent = (
    <div className="flex h-full flex-col gap-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="pos-customer" className="text-xs font-semibold text-ink-secondary">
            Pelanggan
          </label>
          <button
            type="button"
            onClick={() => setQuickCustomerOpen(true)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tambah Baru</span>
          </button>
        </div>
        <select
          id="pos-customer"
          value={selectedCustomerId}
          onChange={(e) => setSelectedCustomerId(e.target.value)}
          className="flex h-11 min-h-[44px] w-full rounded-xl border border-line-control bg-elevated px-3 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">Pembeli Umum (Walk-in)</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
              {c.kasbonBalance > 0 ? ` (Kasbon ${formatCurrency(c.kasbonBalance)})` : ''}
            </option>
          ))}
        </select>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2 min-h-[140px]">
        {cart.length === 0 ? (
          <div className="flex h-full min-h-[160px] flex-col items-center justify-center rounded-xl border border-dashed border-line-control bg-canvas p-6 text-center">
            <ShoppingCart className="h-7 w-7 text-ink-muted mb-2" aria-hidden="true" />
            <p className="text-sm font-semibold text-ink">Keranjang masih kosong</p>
            <p className="text-xs text-ink-muted mt-1">
              Klik produk atau scan barcode/SKU lalu tekan Enter.
            </p>
          </div>
        ) : (
          cart.map((item) => (
            <div
              key={item.product.id}
              className="rounded-xl border border-line bg-elevated p-3 flex items-center justify-between gap-2"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-ink truncate">{item.product.name}</p>
                <p className="text-[11px] font-mono tabular-nums text-ink-muted mt-0.5">
                  {formatCurrency(item.product.price)} / {item.product.unit || 'pcs'}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => updateQty(item.product.id, -1)}
                  aria-label={`Kurangi ${item.product.name}`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line-control bg-surface text-ink hover:bg-canvas"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <span className="w-7 text-center font-mono text-xs font-bold tabular-nums text-ink">
                  {item.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => updateQty(item.product.id, 1)}
                  aria-label={`Tambah ${item.product.name}`}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line-control bg-surface text-ink hover:bg-canvas"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="space-y-3 border-t border-line pt-3">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="pos-discount" className="text-xs font-semibold text-ink-secondary shrink-0">
            Diskon (Rp)
          </label>
          <Input
            id="pos-discount"
            type="number"
            min={0}
            max={subtotal}
            value={discountInput}
            onChange={(e) => setDiscountInput(e.target.value)}
            placeholder="0"
            className="h-9 min-h-[40px] max-w-[140px] text-right font-mono"
          />
        </div>

        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-ink-secondary">
            <span>Subtotal ({totalItems} item)</span>
            <span className="font-mono tabular-nums">{formatCurrency(subtotal)}</span>
          </div>
          {discountAmount > 0 && (
            <div className="flex justify-between text-success">
              <span>Diskon</span>
              <span className="font-mono tabular-nums">-{formatCurrency(discountAmount)}</span>
            </div>
          )}
          {taxAmount > 0 && (
            <div className="flex justify-between text-ink-secondary">
              <span>Pajak ({taxRatePct}%)</span>
              <span className="font-mono tabular-nums">{formatCurrency(taxAmount)}</span>
            </div>
          )}
          <div className="flex justify-between pt-2 border-t border-line text-base font-extrabold text-ink">
            <span>Total</span>
            <span className="font-mono tabular-nums text-accent-text">
              {formatCurrency(totalAmount)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="default"
            disabled={cart.length === 0}
            onClick={handleParkOrder}
            title="Tahan pesanan sementara"
          >
            <PauseCircle className="h-4 w-4" aria-hidden="true" />
            <span>Tahan</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={cart.length === 0}
            onClick={() => {
              setCart([]);
              setDiscountInput('');
            }}
            aria-label="Kosongkan keranjang"
          >
            <Trash2 className="h-4 w-4 text-danger" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="primary"
            size="default"
            disabled={cart.length === 0}
            onClick={() => setPaymentOpen(true)}
            className="flex-1"
          >
            Bayar (Ctrl+Enter)
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">Kasir POS</h1>
          <p className="text-xs sm:text-sm text-ink-muted mt-0.5">
            F2 untuk fokus pencarian/barcode, Ctrl+Enter untuk langsung bayar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={currentShift ? 'secondary' : 'primary'}
            size="sm"
            onClick={() => setShiftModalOpen(true)}
          >
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span>
              {currentShift
                ? `Shift Aktif (${formatCurrency(currentShift.expectedCash ?? currentShift.openingFloat)})`
                : 'Buka Shift Kasir'}
            </span>
          </Button>

          <Link href="/sales/history" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
            <History className="h-4 w-4" aria-hidden="true" />
            <span>Riwayat</span>
          </Link>
        </div>
      </div>

      {parkedOrders.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-3 text-xs">
          <span className="font-bold text-accent-text">Pesanan Ditahan:</span>
          {parkedOrders.map((order) => (
            <button
              key={order.id}
              type="button"
              onClick={() => handleResumeOrder(order.id)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1 font-semibold text-ink hover:border-accent"
            >
              <PlayCircle className="h-3.5 w-3.5 text-accent-text" aria-hidden="true" />
              <span>
                {order.label} ({order.items.reduce((s, i) => s + i.quantity, 0)} item)
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-ink-muted"
                aria-hidden="true"
              />
              <Input
                ref={searchInputRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="Cari nama produk, SKU, atau scan barcode (F2)..."
                className="pl-10"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={selectedCategory === cat}
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  'min-h-[40px] shrink-0 rounded-xl border px-3.5 text-xs font-semibold transition-colors',
                  selectedCategory === cat
                    ? 'border-accent bg-accent text-accent-fg'
                    : 'border-line bg-surface text-ink-secondary hover:text-ink',
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredProducts.length === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title="Produk tidak ditemukan"
              description="Coba kata kunci lain atau tambahkan produk baru di halaman Produk & Stok."
              actionLabel="Kelola Produk"
              actionHref="/products"
            />
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {filteredProducts.map((product) => {
                const inCart = cart.find((c) => c.product.id === product.id)?.quantity ?? 0;
                const isOut = product.stockQuantity <= 0;
                const isLow = !isOut && product.stockQuantity <= (product.minStockLevel ?? 10);

                return (
                  <button
                    key={product.id}
                    type="button"
                    disabled={isOut}
                    onClick={() => addToCart(product)}
                    className={cn(
                      'relative flex flex-col justify-between text-left rounded-2xl border p-4 transition-colors min-h-[126px]',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      isOut
                        ? 'border-line bg-surface opacity-55'
                        : inCart > 0
                          ? 'border-accent bg-[var(--accent-soft)]'
                          : 'border-line bg-surface hover:border-accent',
                    )}
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-ink line-clamp-2 leading-snug">
                          {product.name}
                        </p>
                        {inCart > 0 && (
                          <span className="inline-flex h-6 min-w-[24px] shrink-0 items-center justify-center rounded-full bg-accent px-1.5 font-mono text-xs font-extrabold text-accent-fg tabular-nums">
                            {inCart}
                          </span>
                        )}
                      </div>
                      {(product.sku || product.category) && (
                        <p className="text-[11px] text-ink-muted truncate">
                          {product.category || 'Umum'}
                          {product.sku ? ` | ${product.sku}` : ''}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 pt-2 border-t border-line flex items-end justify-between gap-2">
                      <p className="text-sm sm:text-base font-extrabold font-mono tabular-nums text-accent-text">
                        {formatCurrency(product.price)}
                      </p>
                      <Badge variant={isOut ? 'destructive' : isLow ? 'warning' : 'outline'}>
                        {isOut
                          ? 'Habis'
                          : `${product.stockQuantity} ${product.unit || 'pcs'}`}
                      </Badge>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <aside className="hidden lg:block lg:col-span-4 sticky top-4 rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-line">
            <h2 className="text-base font-bold text-ink">Keranjang Belanja</h2>
            <Badge variant="outline" className="font-mono tabular-nums">
              {totalItems} item
            </Badge>
          </div>
          {cartPanelContent}
        </aside>
      </div>

      {cart.length > 0 && (
        <div className="fixed inset-x-4 bottom-[72px] z-20 lg:hidden print-hidden">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="flex w-full min-h-[52px] items-center justify-between rounded-2xl bg-accent px-4 py-3 text-accent-fg shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="inline-flex items-center gap-2 text-sm font-bold">
              <ShoppingCart className="h-4 w-4" aria-hidden="true" />
              <span>{totalItems} item di keranjang</span>
            </span>
            <span className="font-mono text-sm font-extrabold tabular-nums">
              {formatCurrency(totalAmount)}
            </span>
          </button>
        </div>
      )}

      <Drawer
        isOpen={mobileCartOpen}
        onClose={() => setMobileCartOpen(false)}
        side="bottom"
        title="Keranjang Belanja"
        description={`${totalItems} item siap dibayar`}
      >
        {cartPanelContent}
      </Drawer>

      <PaymentModal
        isOpen={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        totalAmount={totalAmount}
        subtotalAmount={subtotal}
        discountAmount={discountAmount}
        taxAmount={taxAmount}
        hasSelectedCustomer={Boolean(selectedCustomerId)}
        customerName={selectedCustomer?.name}
        loading={submitting}
        onConfirm={handleConfirmPayment}
      />

      <ReceiptModal
        isOpen={Boolean(receiptSale)}
        onClose={() => setReceiptSale(null)}
        sale={receiptSale}
        storeName={storeName}
        storeAddress={storeAddress}
        storePhone={storePhone}
        receiptFooter={receiptFooter}
        cashierName={cashierName}
      />

      <ShiftModal
        isOpen={shiftModalOpen}
        onClose={() => setShiftModalOpen(false)}
        currentShift={currentShift}
        onShiftUpdated={setCurrentShift}
      />

      <QuickCustomerModal
        isOpen={quickCustomerOpen}
        onClose={() => setQuickCustomerOpen(false)}
        onCustomerCreated={(customer) => {
          setCustomers((prev) => [customer, ...prev]);
          setSelectedCustomerId(customer.id);
        }}
      />
    </div>
  );
}
