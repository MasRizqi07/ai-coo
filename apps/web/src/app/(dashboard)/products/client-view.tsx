'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDownUp,
  ClipboardList,
  Edit3,
  Package,
  PackagePlus,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  InventoryMovementRecord,
  InventoryMovementType,
  Product,
} from '@ai-coo/shared-types';
import { cn, formatCurrency, formatDateTimeIndonesian } from '../../../lib/utils';
import { Card, CardContent } from '../../../components/ui/Card';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { Label } from '../../../components/ui/Label';
import { Modal } from '../../../components/ui/Modal';
import { Drawer } from '../../../components/ui/Drawer';
import { EmptyState } from '../../../components/ui/EmptyState';
import {
  adjustStockAction,
  createProductAction,
  deleteProductAction,
  getProductMovementsAction,
  restockProductAction,
  updateProductAction,
} from '../../actions/products';
import { toast } from 'sonner';

interface ProductsClientViewProps {
  initialProducts: Product[];
  isOwner: boolean;
  initialSearch?: string;
  initialRestockId?: string;
}

type StockFilter = 'ALL' | 'LOW' | 'OUT';

const MOVEMENT_LABELS: Record<string, string> = {
  SALE: 'Penjualan POS',
  VOID_RESTORE: 'Pengembalian Void',
  RESTOCK: 'Restok Masuk',
  ADJUSTMENT: 'Koreksi Stok',
  STOCK_OPNAME: 'Stok Opname',
};

export default function ProductsClientView({
  initialProducts,
  isOwner,
  initialSearch = '',
  initialRestockId = '',
}: ProductsClientViewProps) {
  const router = useRouter();
  const [products, setProducts] = React.useState<Product[]>(initialProducts);
  const [search, setSearch] = React.useState(initialSearch);
  const [stockFilter, setStockFilter] = React.useState<StockFilter>('ALL');

  const [formModalOpen, setFormModalOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<Product | null>(null);

  const [restockTarget, setRestockTarget] = React.useState<Product | null>(() => {
    if (!initialRestockId || !isOwner) return null;
    return initialProducts.find((p) => p.id === initialRestockId) || null;
  });
  const [restockQty, setRestockQty] = React.useState('10');

  const [adjustTarget, setAdjustTarget] = React.useState<Product | null>(null);
  const [adjustType, setAdjustType] = React.useState<
    InventoryMovementType.STOCK_OPNAME | InventoryMovementType.ADJUSTMENT
  >(InventoryMovementType.STOCK_OPNAME);
  const [adjustNewQty, setAdjustNewQty] = React.useState('');
  const [adjustNotes, setAdjustNotes] = React.useState('');

  const [ledgerProduct, setLedgerProduct] = React.useState<Product | null>(null);
  const [movements, setMovements] = React.useState<InventoryMovementRecord[]>([]);
  const [loadingLedger, setLoadingLedger] = React.useState(false);

  const [deleteTarget, setDeleteTarget] = React.useState<Product | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    setProducts(initialProducts);
  }, [initialProducts]);

  const filteredProducts = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const min = p.minStockLevel ?? 10;
      if (stockFilter === 'OUT' && p.stockQuantity > 0) return false;
      if (stockFilter === 'LOW' && p.stockQuantity > min) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        (p.barcode && p.barcode.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q))
      );
    });
  }, [products, search, stockFilter]);

  const lowStockCount = products.filter((p) => p.stockQuantity <= (p.minStockLevel ?? 10)).length;
  const totalInventoryValue = products.reduce(
    (sum, p) => sum + (p.costPrice ?? p.price) * Math.max(0, p.stockQuantity),
    0,
  );

  async function handleSaveProduct(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    const fd = new FormData(e.currentTarget);

    const res = editingProduct
      ? await updateProductAction(editingProduct.id, fd)
      : await createProductAction(fd);

    setSubmitting(false);
    if (!res.success) {
      toast.error(res.error || 'Gagal menyimpan produk.');
      return;
    }

    toast.success(editingProduct ? 'Produk berhasil diperbarui.' : 'Produk baru ditambahkan.');
    setFormModalOpen(false);
    setEditingProduct(null);
    router.refresh();
  }

  async function handleRestock(e: React.FormEvent) {
    e.preventDefault();
    if (!restockTarget) return;
    const qty = Number(restockQty);
    if (!Number.isInteger(qty) || qty <= 0) {
      toast.error('Jumlah restok harus bilangan bulat positif.');
      return;
    }

    setSubmitting(true);
    const res = await restockProductAction(restockTarget.id, qty);
    setSubmitting(false);

    if (!res.success) {
      toast.error(res.error || 'Gagal menambah stok.');
      return;
    }

    setProducts((prev) =>
      prev.map((p) =>
        p.id === restockTarget.id ? { ...p, stockQuantity: p.stockQuantity + qty } : p,
      ),
    );
    toast.success(`Stok ${restockTarget.name} ditambah +${qty}.`);
    setRestockTarget(null);
    setRestockQty('10');
    router.refresh();
  }

  async function handleAdjustStock(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustTarget) return;
    const newQuantity = Number(adjustNewQty);
    if (!Number.isInteger(newQuantity) || newQuantity < 0) {
      toast.error('Masukkan jumlah stok fisik >= 0.');
      return;
    }
    if (adjustNotes.trim().length < 3) {
      toast.error('Catatan audit minimal 3 karakter.');
      return;
    }

    setSubmitting(true);
    const res = await adjustStockAction(adjustTarget.id, {
      newQuantity,
      type: adjustType,
      notes: adjustNotes.trim(),
    });
    setSubmitting(false);

    if (!res.success) {
      toast.error(res.error || 'Gagal menyesuaikan stok.');
      return;
    }

    setProducts((prev) =>
      prev.map((p) => (p.id === adjustTarget.id ? { ...p, stockQuantity: newQuantity } : p)),
    );
    toast.success(`Penyesuaian stok ${adjustTarget.name} tersimpan.`);
    setAdjustTarget(null);
    setAdjustNewQty('');
    setAdjustNotes('');
    router.refresh();
  }

  async function handleOpenLedger(product: Product) {
    setLedgerProduct(product);
    setMovements([]);
    setLoadingLedger(true);
    const res = await getProductMovementsAction(product.id);
    setLoadingLedger(false);
    if (res.success) {
      setMovements(res.movements);
    } else {
      toast.error(res.error || 'Gagal memuat riwayat stok.');
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setSubmitting(true);
    const res = await deleteProductAction(deleteTarget.id);
    setSubmitting(false);

    if (!res.success) {
      toast.error(res.error || 'Gagal menghapus produk.');
      return;
    }

    setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
    toast.success(`Produk ${deleteTarget.name} dihapus.`);
    setDeleteTarget(null);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-ink">
            Produk &amp; Manajemen Stok
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Pantau harga jual, margin HPP, batas stok minimum, opname, dan kartu mutasi barang.
          </p>
        </div>

        {isOwner && (
          <Button
            variant="primary"
            onClick={() => {
              setEditingProduct(null);
              setFormModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tambah Produk</span>
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-ink-muted">Total Produk Aktif</p>
            <p className="mt-1 text-xl font-extrabold font-mono tabular-nums text-ink">
              {products.length} SKU
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-ink-muted">Stok Menipis / Habis</p>
            <p
              className={cn(
                'mt-1 text-xl font-extrabold font-mono tabular-nums',
                lowStockCount > 0 ? 'text-danger' : 'text-success',
              )}
            >
              {lowStockCount} produk
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-semibold text-ink-muted">Estimasi Nilai Inventaris</p>
            <p className="mt-1 text-xl font-extrabold font-mono tabular-nums text-ink">
              {formatCurrency(totalInventoryValue)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-ink-muted"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama produk, SKU, barcode, atau kategori..."
            className="pl-10"
          />
        </div>
        <div className="inline-flex rounded-xl border border-line bg-surface p-1">
          {(
            [
              { key: 'ALL', label: 'Semua' },
              { key: 'LOW', label: `Menipis (${lowStockCount})` },
              { key: 'OUT', label: 'Habis' },
            ] as Array<{ key: StockFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              aria-pressed={stockFilter === tab.key}
              onClick={() => setStockFilter(tab.key)}
              className={cn(
                'min-h-[38px] rounded-lg px-3 text-xs font-semibold transition-colors',
                stockFilter === tab.key
                  ? 'bg-accent text-accent-fg'
                  : 'text-ink-secondary hover:text-ink',
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Belum ada produk sesuai filter"
          description={
            isOwner
              ? 'Tambahkan produk pertama Anda untuk mulai berjualan di Kasir POS.'
              : 'Tidak ada produk yang cocok dengan kata kunci pencarian Anda.'
          }
          actionLabel={isOwner ? 'Tambah Produk Baru' : undefined}
          onAction={
            isOwner
              ? () => {
                  setEditingProduct(null);
                  setFormModalOpen(true);
                }
              : undefined
          }
        />
      ) : (
        <>
          <div className="hidden md:block overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-elevated text-ink-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Produk &amp; SKU</th>
                  <th className="px-4 py-3 font-semibold">Kategori</th>
                  <th className="px-4 py-3 font-semibold text-right">Harga Jual</th>
                  <th className="px-4 py-3 font-semibold text-right">HPP / Margin</th>
                  <th className="px-4 py-3 font-semibold text-right">Stok</th>
                  <th className="px-4 py-3 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredProducts.map((p) => {
                  const isOut = p.stockQuantity <= 0;
                  const isLow = !isOut && p.stockQuantity <= (p.minStockLevel ?? 10);
                  const marginPct =
                    p.costPrice && p.price > 0
                      ? Math.round(((p.price - p.costPrice) / p.price) * 100)
                      : null;

                  return (
                    <tr key={p.id} className="hover:bg-elevated/60 transition-colors">
                      <td className="px-4 py-3">
                        <p className="font-bold text-ink">{p.name}</p>
                        <p className="text-[11px] font-mono text-ink-muted">
                          {p.sku || 'Tanpa SKU'}
                          {p.barcode ? ` | ${p.barcode}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{p.category || 'Umum'}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-ink">
                        {formatCurrency(p.price)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-ink-secondary">
                        {p.costPrice ? (
                          <div>
                            <p>{formatCurrency(p.costPrice)}</p>
                            {marginPct !== null && (
                              <p
                                className={cn(
                                  'text-[11px] font-semibold',
                                  marginPct < 0 ? 'text-danger' : 'text-success',
                                )}
                              >
                                Margin {marginPct}%
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-ink-muted">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Badge variant={isOut ? 'destructive' : isLow ? 'warning' : 'success'}>
                          {p.stockQuantity} {p.unit || 'pcs'}
                        </Badge>
                        <p className="mt-0.5 text-[10px] text-ink-muted">Min {p.minStockLevel}</p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleOpenLedger(p)}
                            title="Riwayat mutasi stok"
                          >
                            <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Kartu</span>
                          </Button>
                          {isOwner && (
                            <>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  setRestockTarget(p);
                                  setRestockQty('10');
                                }}
                              >
                                <PackagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Restok</span>
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setAdjustTarget(p);
                                  setAdjustType(InventoryMovementType.STOCK_OPNAME);
                                  setAdjustNewQty(String(p.stockQuantity));
                                  setAdjustNotes('');
                                }}
                                title="Stok opname atau koreksi"
                              >
                                <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setEditingProduct(p);
                                  setFormModalOpen(true);
                                }}
                                aria-label={`Edit ${p.name}`}
                              >
                                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              </Button>
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => setDeleteTarget(p)}
                                aria-label={`Hapus ${p.name}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="md:hidden space-y-3">
            {filteredProducts.map((p) => {
              const isOut = p.stockQuantity <= 0;
              const isLow = !isOut && p.stockQuantity <= (p.minStockLevel ?? 10);
              return (
                <Card key={p.id}>
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-ink">{p.name}</p>
                        <p className="text-xs text-ink-muted">
                          {p.category || 'Umum'}
                          {p.sku ? ` | ${p.sku}` : ''}
                        </p>
                      </div>
                      <Badge variant={isOut ? 'destructive' : isLow ? 'warning' : 'success'}>
                        {p.stockQuantity} {p.unit || 'pcs'}
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="font-bold text-accent-text">{formatCurrency(p.price)}</span>
                      <span className="text-ink-muted">
                        HPP: {p.costPrice ? formatCurrency(p.costPrice) : '-'}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-line">
                      <Button variant="ghost" size="sm" onClick={() => handleOpenLedger(p)}>
                        <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Mutasi</span>
                      </Button>
                      {isOwner && (
                        <>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setRestockTarget(p);
                              setRestockQty('10');
                            }}
                          >
                            Restok
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setAdjustTarget(p);
                              setAdjustType(InventoryMovementType.STOCK_OPNAME);
                              setAdjustNewQty(String(p.stockQuantity));
                              setAdjustNotes('');
                            }}
                          >
                            Opname
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditingProduct(p);
                              setFormModalOpen(true);
                            }}
                          >
                            Edit
                          </Button>
                        </>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </>
      )}

      <Modal
        isOpen={formModalOpen}
        onClose={() => {
          setFormModalOpen(false);
          setEditingProduct(null);
        }}
        maxWidth="lg"
        title={editingProduct ? `Edit ${editingProduct.name}` : 'Tambah Produk Baru'}
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="prod-name" required>
                Nama Produk
              </Label>
              <Input
                id="prod-name"
                name="name"
                defaultValue={editingProduct?.name || ''}
                placeholder="Contoh: Kopi Susu Gula Aren"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-category">Kategori</Label>
              <Input
                id="prod-category"
                name="category"
                defaultValue={editingProduct?.category || 'Umum'}
                placeholder="Minuman / Sembako"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-unit">Satuan</Label>
              <Input
                id="prod-unit"
                name="unit"
                defaultValue={editingProduct?.unit || 'pcs'}
                placeholder="pcs, gelas, kg, sak"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-sku">SKU (Opsional)</Label>
              <Input
                id="prod-sku"
                name="sku"
                defaultValue={editingProduct?.sku || ''}
                placeholder="KOP-001"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-barcode">Barcode (Opsional)</Label>
              <Input
                id="prod-barcode"
                name="barcode"
                defaultValue={editingProduct?.barcode || ''}
                placeholder="8991234567890"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-price" required>
                Harga Jual (Rp)
              </Label>
              <Input
                id="prod-price"
                name="price"
                type="number"
                min={0}
                defaultValue={editingProduct?.price ?? ''}
                required
                className="font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-cost">Harga Modal / HPP (Rp)</Label>
              <Input
                id="prod-cost"
                name="costPrice"
                type="number"
                min={0}
                defaultValue={editingProduct?.costPrice ?? ''}
                className="font-mono"
              />
            </div>

            {!editingProduct && (
              <div className="space-y-1.5">
                <Label htmlFor="prod-stock" required>
                  Stok Awal
                </Label>
                <Input
                  id="prod-stock"
                  name="stockQuantity"
                  type="number"
                  min={0}
                  defaultValue={0}
                  required
                  className="font-mono"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="prod-min">Batas Stok Minimum</Label>
              <Input
                id="prod-min"
                name="minStockLevel"
                type="number"
                min={0}
                defaultValue={editingProduct?.minStockLevel ?? 10}
                className="font-mono"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-line">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setFormModalOpen(false);
                setEditingProduct(null);
              }}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              {editingProduct ? 'Simpan Perubahan' : 'Simpan Produk'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(restockTarget)}
        onClose={() => setRestockTarget(null)}
        maxWidth="sm"
        title={restockTarget ? `Restok ${restockTarget.name}` : 'Restok Produk'}
        description={
          restockTarget
            ? `Stok saat ini: ${restockTarget.stockQuantity} ${restockTarget.unit || 'pcs'}`
            : undefined
        }
      >
        <form onSubmit={handleRestock} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="restock-qty" required>
              Jumlah Tambahan Stok
            </Label>
            <Input
              id="restock-qty"
              type="number"
              min={1}
              value={restockQty}
              onChange={(e) => setRestockQty(e.target.value)}
              className="font-mono font-bold"
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <Button type="button" variant="ghost" onClick={() => setRestockTarget(null)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              Tambah Stok
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        maxWidth="sm"
        title={adjustTarget ? `Stok Opname: ${adjustTarget.name}` : 'Penyesuaian Stok'}
        description={
          adjustTarget
            ? `Stok sistem saat ini: ${adjustTarget.stockQuantity} ${adjustTarget.unit || 'pcs'}`
            : undefined
        }
      >
        <form onSubmit={handleAdjustStock} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="adj-type">Jenis Penyesuaian</Label>
            <select
              id="adj-type"
              value={adjustType}
              onChange={(e) =>
                setAdjustType(
                  e.target.value as
                    | InventoryMovementType.STOCK_OPNAME
                    | InventoryMovementType.ADJUSTMENT,
                )
              }
              className="flex h-11 min-h-[44px] w-full rounded-xl border border-line-control bg-elevated px-3 text-sm text-ink"
            >
              <option value={InventoryMovementType.STOCK_OPNAME}>Stok Opname (Hitung Fisik)</option>
              <option value={InventoryMovementType.ADJUSTMENT}>Koreksi / Rusak / Hilang</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="adj-qty" required>
              Jumlah Stok Fisik Baru ({adjustTarget?.unit || 'pcs'})
            </Label>
            <Input
              id="adj-qty"
              type="number"
              min={0}
              value={adjustNewQty}
              onChange={(e) => setAdjustNewQty(e.target.value)}
              placeholder="Contoh: 25"
              className="font-mono font-bold"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="adj-notes" required>
              Catatan Audit
            </Label>
            <Input
              id="adj-notes"
              value={adjustNotes}
              onChange={(e) => setAdjustNotes(e.target.value)}
              placeholder="Contoh: Hasil hitung fisik akhir pekan"
              minLength={3}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <Button type="button" variant="ghost" onClick={() => setAdjustTarget(null)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              Simpan Penyesuaian
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        maxWidth="sm"
        title="Hapus Produk"
        description={
          deleteTarget
            ? `Produk "${deleteTarget.name}" akan disembunyikan dari kasir namun riwayat transaksi lama tetap aman.`
            : undefined
        }
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
            Batal
          </Button>
          <Button variant="danger" loading={submitting} onClick={handleDelete}>
            Hapus Produk
          </Button>
        </div>
      </Modal>

      <Drawer
        isOpen={Boolean(ledgerProduct)}
        onClose={() => setLedgerProduct(null)}
        title={ledgerProduct ? `Kartu Stok: ${ledgerProduct.name}` : 'Kartu Mutasi Stok'}
        description={
          ledgerProduct
            ? `Stok aktif: ${ledgerProduct.stockQuantity} ${ledgerProduct.unit || 'pcs'}`
            : undefined
        }
      >
        {loadingLedger ? (
          <p className="text-xs text-ink-muted">Memuat riwayat mutasi stok...</p>
        ) : movements.length === 0 ? (
          <p className="text-xs text-ink-muted">Belum ada catatan mutasi untuk produk ini.</p>
        ) : (
          <div className="space-y-2.5 text-xs">
            {movements.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-line bg-elevated p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-ink">
                    {MOVEMENT_LABELS[m.type] || m.type}
                  </span>
                  <span
                    className={cn(
                      'font-mono font-extrabold tabular-nums',
                      m.quantityDelta > 0 ? 'text-success' : 'text-danger',
                    )}
                  >
                    {m.quantityDelta > 0 ? '+' : ''}
                    {m.quantityDelta}
                  </span>
                </div>
                <div className="flex justify-between text-[11px] text-ink-muted font-mono tabular-nums">
                  <span>
                    Saldo: {m.stockBefore} -&gt; {m.stockAfter}
                  </span>
                  <span>{formatDateTimeIndonesian(m.createdAt)}</span>
                </div>
                {m.notes && <p className="text-[11px] text-ink-secondary">{m.notes}</p>}
              </div>
            ))}
          </div>
        )}
      </Drawer>
    </div>
  );
}
