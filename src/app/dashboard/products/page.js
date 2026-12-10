'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { getDiscountInfo, isLowStock } from '@/utils/products'
import { downloadCsv, toCsvString, validateImportedProductsCsv } from '@/utils/csv'
import { resolveProductImage } from '@/utils/media'
import { formatCurrency } from '@/utils/format'
import SpotlightCard from '@/components/ui/SpotlightCard'
import ProductImageFallback from '@/components/ui/ProductImageFallback'
import { Search, X } from 'lucide-react'

const STATUS_BADGE = {
  active: 'bg-green-100 text-green-700',
  draft: 'bg-amber-100 text-amber-800',
  archived: 'bg-[#E3D2B4] text-[#5B5347]',
  inactive: 'bg-[#E3D2B4] text-[#5B5347]',
}

export default function ProductsList() {
  const [shopId, setShopId] = useState(null)
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [updatingId, setUpdatingId] = useState(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  const [importPreview, setImportPreview] = useState(null)
  const [importing, setImporting] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const csvInputRef = useRef(null)
  const router = useRouter()

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return products.filter((p) => {
      const pStatus = p.status === 'inactive' ? 'draft' : p.status || 'active'
      const matchesStatus =
        statusFilter === 'all'
          ? true
          : statusFilter === 'low_stock'
          ? isLowStock(p)
          : pStatus === statusFilter
      const matchesQuery =
        !q ||
        p.name?.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q)
      return matchesStatus && matchesQuery
    })
  }, [products, searchQuery, statusFilter])

  useEffect(() => {
    const loadProducts = async () => {
      const supabase = createClient()

      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }

      const { data: shop } = await supabase
        .from('shops')
        .select('id')
        .eq('owner_id', user.id)
        .single()

      if (!shop) {
        setLoading(false)
        return
      }

      setShopId(shop.id)

      const { data } = await supabase
        .from('products')
        .select('*')
        .eq('shop_id', shop.id)
        .order('created_at', { ascending: false })

      setProducts(data || [])
      setLoading(false)
    }

    loadProducts()
  }, [router])

  const handleStatusChange = async (productId, newStatus) => {
    setUpdatingId(productId)
    setError(null)
    const supabase = createClient()

    const { error: updateError } = await supabase
      .from('products')
      .update({ status: newStatus })
      .eq('id', productId)

    setUpdatingId(null)

    if (updateError) {
      setError(updateError.message)
      return
    }

    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, status: newStatus } : p))
    )
  }

  const handleDelete = async (productId) => {
    setDeletingId(productId)
    setError(null)
    const supabase = createClient()

    const { error: deleteError } = await supabase
      .from('products')
      .delete()
      .eq('id', productId)

    setDeletingId(null)
    setConfirmDeleteId(null)

    if (deleteError) {
      setError(deleteError.message)
      return
    }

    setProducts((prev) => prev.filter((p) => p.id !== productId))
  }

  const handleExportCsv = () => {
    const headers = [
      'name',
      'description',
      'price',
      'compare_at_price',
      'category',
      'stock_quantity',
      'low_stock_threshold',
      'status',
      'image_url',
      'variants',
    ]
    const rows = products.map((p) => ({
      name: p.name,
      description: p.description || '',
      price: p.price,
      compare_at_price: p.compare_at_price ?? '',
      category: p.category || '',
      stock_quantity: p.stock_quantity,
      low_stock_threshold: p.low_stock_threshold ?? 5,
      status: p.status || 'active',
      image_url: p.image_url || '',
      variants: Array.isArray(p.variants) && p.variants.length > 0 ? JSON.stringify(p.variants) : '',
    }))
    const csv = toCsvString(headers, rows)
    const today = new Date().toISOString().slice(0, 10)
    downloadCsv(`bazarhq-products-${today}.csv`, csv)
  }

  const handleCsvFileSelect = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    setSuccess(null)
    const text = await file.text()
    const result = validateImportedProductsCsv(text)
    setImportPreview({ fileName: file.name, ...result })
    e.target.value = ''
  }

  const handleConfirmImport = async () => {
    if (!shopId || !importPreview?.validRows?.length) return
    setImporting(true)
    setError(null)

    const supabase = createClient()
    const payload = importPreview.validRows.map((row) => ({
      ...row,
      shop_id: shopId,
    }))

    const { data, error: insertError } = await supabase
      .from('products')
      .insert(payload)
      .select()

    setImporting(false)

    if (insertError) {
      setError('Bulk import failed: ' + insertError.message)
      return
    }

    setProducts((prev) => [...(data || []), ...prev])
    setSuccess(`Imported ${(data || []).length} products from ${importPreview.fileName}.`)
    setImportPreview(null)
  }

  return (
    <div className="px-4 sm:px-6 py-8 sm:py-10">
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-7">
          <div>
            <p className="text-[11px] tracking-[0.18em] uppercase text-[#8A7C63] font-semibold">
              Catalog &amp; Inventory
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#241F1C] mt-1">
              Your products
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleCsvFileSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              disabled={!shopId}
              className="bg-[#FFFDF8] border border-[#DDCBAE] hover:border-[#A6472F]/60 disabled:opacity-50 text-[#5B5347] font-medium px-3.5 py-2.5 rounded-xl transition-colors text-xs sm:text-sm shadow-2xs cursor-pointer"
            >
              Import CSV
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={products.length === 0}
              className="bg-[#FFFDF8] border border-[#DDCBAE] hover:border-[#A6472F]/60 disabled:opacity-50 text-[#5B5347] font-medium px-3.5 py-2.5 rounded-xl transition-colors text-xs sm:text-sm shadow-2xs cursor-pointer"
            >
              Export CSV
            </button>
            <Link
              href="/dashboard/products/new"
              className="bg-[#A6472F] hover:bg-[#7C331F] text-[#FBF6EC] font-semibold px-4 py-2.5 rounded-xl shadow-xs transition-colors text-xs sm:text-sm"
            >
              + Add product
            </Link>
          </div>
        </div>

        {error && (
          <p className="mb-4 text-sm text-[#A6472F] bg-[#A6472F]/10 px-4 py-2.5 rounded-xl">
            {error}
          </p>
        )}
        {success && (
          <p className="mb-4 text-sm text-green-700 bg-green-50 border border-green-200 px-4 py-2.5 rounded-xl">
            {success}
          </p>
        )}

        {/* CSV Import Validation Preview */}
        {importPreview && (
          <div className="mb-6 bg-[#FBF6EC] rounded-2xl border border-[#E3D2B4] p-5 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-semibold text-[#241F1C]">
                  CSV Import Preview ({importPreview.fileName})
                </h2>
                <p className="text-xs text-[#6B6055] mt-0.5">
                  {importPreview.validRows.length} valid row(s) ready ·{' '}
                  {importPreview.errors.length} error(s)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="text-xs text-[#8A7C63] hover:text-[#241F1C]"
              >
                Dismiss
              </button>
            </div>

            {importPreview.errors.length > 0 && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 space-y-1 max-h-32 overflow-y-auto">
                {importPreview.errors.map((err, i) => (
                  <p key={i} className="text-xs text-red-700">
                    {err}
                  </p>
                ))}
              </div>
            )}

            {importPreview.validRows.length > 0 && (
              <div className="overflow-x-auto border border-[#E3D2B4] rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F7EFE0] text-[#5B5347]">
                    <tr>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Price</th>
                      <th className="px-3 py-2">Stock</th>
                      <th className="px-3 py-2">Category</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3D2B4]/60 bg-white/60">
                    {importPreview.validRows.slice(0, 8).map((row, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 font-medium text-[#241F1C]">{row.name}</td>
                        <td className="px-3 py-2 text-[#5B5347]">{formatCurrency(row.price)}</td>
                        <td className="px-3 py-2 text-[#5B5347]">{row.stock_quantity}</td>
                        <td className="px-3 py-2 text-[#8A7C63]">{row.category || '-'}</td>
                        <td className="px-3 py-2 capitalize text-[#5B5347]">{row.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {importPreview.validRows.length > 8 && (
                  <p className="px-3 py-2 text-[11px] text-[#8A7C63] bg-white/40">
                    +{importPreview.validRows.length - 8} more row(s)
                  </p>
                )}
              </div>
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={importing || importPreview.validRows.length === 0}
                onClick={handleConfirmImport}
                className="bg-[#A6472F] hover:bg-[#7C331F] disabled:opacity-50 text-[#FBF6EC] text-xs sm:text-sm font-medium px-4 py-2 rounded-lg"
              >
                {importing
                  ? 'Importing...'
                  : `Import ${importPreview.validRows.length} Product(s)`}
              </button>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="text-xs sm:text-sm text-[#5B5347] px-3 py-2"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 animate-pulse">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-72 bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6]" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-[#FFFDF9] rounded-3xl border border-[#E4D3B6] px-8 py-14 text-center shadow-warm-sm">
            <p className="text-[#6B6055]">No products yet. Add your first one or import a CSV.</p>
          </div>
        ) : (
          <>
            {/* Interactive Search & Filter Toolbar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {[
                  { id: 'all', label: `All (${products.length})` },
                  { id: 'active', label: 'Active' },
                  { id: 'draft', label: 'Draft' },
                  { id: 'archived', label: 'Archived' },
                  { id: 'low_stock', label: 'Low Stock' },
                ].map((tab) => {
                  const active = statusFilter === tab.id
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setStatusFilter(tab.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 transition-all cursor-pointer ${
                        active
                          ? 'bg-[#241F1C] text-[#FFFDF9] shadow-warm-sm'
                          : 'bg-[#FFFDF9] border border-[#E4D3B6] text-[#5B5347] hover:border-[#A6472F]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  )
                })}
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-[#8A7C63] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products..."
                  className="w-full bg-[#FFFDF9] border border-[#DFCCA8] focus:border-[#A6472F] focus:ring-2 focus:ring-[#A6472F]/20 outline-none rounded-xl pl-10 pr-9 py-2 text-sm text-[#241F1C] placeholder:text-[#B8AA90] transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear product search"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8A7C63] hover:text-[#241F1C]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="bg-[#FFFDF9] rounded-3xl border border-[#E4D3B6] px-8 py-12 text-center shadow-warm-sm">
                <p className="text-[#6B6055] text-sm">No products match your filter.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredProducts.map((product) => {
                  const status = product.status || 'active'
                  const isConfirming = confirmDeleteId === product.id
                  const lowStock = isLowStock(product)
                  const { hasDiscount, discountPercent } = getDiscountInfo(
                    product.price,
                    product.compare_at_price
                  )
                  const variantCount = Array.isArray(product.variants)
                    ? product.variants.length
                    : 0

                  const imgSrc = resolveProductImage(product)

                  return (
                    <SpotlightCard
                      key={product.id}
                      className="card-interactive group bg-[#FFFDF9] rounded-2xl border border-[#E4D3B6] shadow-warm-sm hover:shadow-warm-md hover:border-[#A6472F]/50 flex flex-col"
                    >
                  <div className="relative h-44 overflow-hidden">
                    {imgSrc ? (
                      <img
                        src={imgSrc}
                        alt={product.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <ProductImageFallback
                        category={product.category}
                        name={product.name}
                      />
                    )}
                    {lowStock && (
                      <span className="absolute top-2.5 left-2.5 text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-red-100 text-red-700 border border-red-200">
                        {product.stock_quantity === 0 ? 'Out of stock' : 'Low Stock'}
                      </span>
                    )}
                    {hasDiscount && (
                      <span className="absolute top-2.5 right-2.5 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#A6472F] text-[#FBF6EC]">
                        -{discountPercent}%
                      </span>
                    )}
                  </div>
                  <div className="p-4 flex-1 flex flex-col">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h3 className="font-semibold text-[#241F1C] line-clamp-1">
                        {product.name}
                      </h3>
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-full font-medium capitalize shrink-0 ${
                          STATUS_BADGE[status] || STATUS_BADGE.archived
                        }`}
                      >
                        {status}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-2">
                      <p className="text-sm font-semibold text-[#241F1C]">
                        {formatCurrency(product.price)}
                      </p>
                      {hasDiscount && (
                        <p className="text-xs text-[#8A7C63] line-through">
                          {formatCurrency(product.compare_at_price)}
                        </p>
                      )}
                    </div>
                    <p className="text-xs text-[#8A7C63] mt-1">
                      Stock: {product.stock_quantity}
                      {variantCount > 0 ? ` · ${variantCount} variant group(s)` : ''}
                    </p>

                    <div className="mt-3 pt-3 border-t border-[#E3D2B4]/70 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs text-[#8A7C63]">Status</label>
                        <select
                          value={status === 'inactive' ? 'draft' : status}
                          disabled={updatingId === product.id}
                          onChange={(e) => handleStatusChange(product.id, e.target.value)}
                          className="text-xs border border-[#DDCBAE] rounded-lg px-2.5 py-1 bg-white/70 text-[#241F1C] outline-none focus:border-[#A6472F] disabled:opacity-50"
                        >
                          <option value="active">Active</option>
                          <option value="draft">Draft</option>
                          <option value="archived">Archived</option>
                        </select>
                      </div>

                      {isConfirming ? (
                        <div className="bg-[#A6472F]/10 rounded-lg p-2.5 flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[#A6472F]">
                            Delete product?
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleDelete(product.id)}
                              disabled={deletingId === product.id}
                              className="text-xs bg-[#A6472F] hover:bg-[#7C331F] disabled:opacity-50 text-[#FBF6EC] font-medium px-2.5 py-1 rounded-md"
                            >
                              {deletingId === product.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              disabled={deletingId === product.id}
                              className="text-xs text-[#5B5347] hover:text-[#241F1C] font-medium px-1.5 py-1"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between pt-0.5">
                          <Link
                            href={`/dashboard/products/${product.id}/edit`}
                            className="text-xs font-medium text-[#A6472F] hover:underline"
                          >
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(product.id)}
                            className="text-xs font-medium text-[#8A7C63] hover:text-[#A6472F]"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </SpotlightCard>
              )
            })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
