import { useState } from 'react'
import { ChevronDown, ImagePlus, Link2, Package, Plus, Trash2, X } from 'lucide-react'
import type { Product } from '@/types/campaign'
import { CREATOR_CATEGORIES } from '@/components/campaign/options'
import { formatVND, uid } from '@/lib/campaign'
import { Field } from '../ui'
import { SectionWrap, type SectionProps } from './shared'

interface ProductCardProps {
  product: Product
  index: number
  onChange: (patch: Partial<Product>) => void
  onRemove: () => void
}

function ProductCard({ product, index, onChange, onRemove }: ProductCardProps) {
  const [open, setOpen] = useState(index === 0)

  const handleImage = (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') onChange({ image: reader.result })
    }
    reader.readAsDataURL(file)
  }

  return (
    <article className={`product-card ${open ? 'open' : ''}`}>
      <div className="product-card-head">
        <button type="button" className="product-summary" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          <span className="product-thumb">
            {product.image ? (
              <img src={product.image} alt="" />
            ) : (
              <Package size={18} />
            )}
          </span>
          <span className="product-title-block">
            <span className="product-index">Product {String(index + 1).padStart(2, '0')}</span>
            <strong>{product.name.trim() || 'Untitled product'}</strong>
            <span className="product-meta">
              {product.category || 'No category'} · {formatVND(product.price)} · Qty {product.quantity || 0}
            </span>
          </span>
        </button>
        <div className="product-head-actions">
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOpen((v) => !v)}>
            {open ? 'Done' : 'Edit'}
          </button>
          <button type="button" className="btn-icon product-remove" onClick={onRemove} aria-label={`Remove ${product.name || 'product'}`}>
            <Trash2 size={14} />
          </button>
          <button
            type="button"
            className={`btn-icon product-caret ${open ? 'open' : ''}`}
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Collapse product' : 'Expand product'}
          >
            <ChevronDown size={16} />
          </button>
        </div>
      </div>

      {open && (
        <div className="product-body">
          <div className="product-media">
            {product.image ? (
              <div className="product-image-preview">
                <img src={product.image} alt={product.name || 'Product preview'} />
                <button type="button" className="file-remove" onClick={() => onChange({ image: undefined })} aria-label="Remove product image">
                  <X size={12} />
                </button>
              </div>
            ) : (
              <label className="product-image-drop">
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => handleImage(e.target.files?.[0])}
                />
                <ImagePlus size={20} />
                <strong>Add product image</strong>
                <span>JPG or PNG, up to 5 MB</span>
              </label>
            )}
            <p className="product-media-note">A clear product photo helps creators plan the shot.</p>
          </div>

          <div className="product-fields">
            <div className="form-grid cols-2">
              <Field label="Product Name" htmlFor={`product-name-${product.id}`}>
                <input
                  id={`product-name-${product.id}`}
                  className="input"
                  value={product.name}
                  placeholder="e.g. Lumi Glow Serum"
                  onChange={(e) => onChange({ name: e.target.value })}
                />
              </Field>
              <Field label="Product Category" htmlFor={`product-category-${product.id}`}>
                <select
                  id={`product-category-${product.id}`}
                  className="select"
                  value={product.category}
                  onChange={(e) => onChange({ category: e.target.value })}
                >
                  <option value="">Select category</option>
                  {CREATOR_CATEGORIES.concat('Other').map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </Field>
              <Field label="Product Description" className="span-2" htmlFor={`product-description-${product.id}`}>
                <textarea
                  id={`product-description-${product.id}`}
                  className="textarea"
                  rows={3}
                  value={product.description}
                  placeholder="Describe the product, its key benefits and what makes it special..."
                  onChange={(e) => onChange({ description: e.target.value })}
                />
              </Field>
              <Field label="Estimated Retail Price" htmlFor={`product-price-${product.id}`} hint={product.price > 0 ? formatVND(product.price) : 'In Vietnamese dong (VND)'}>
                <div className="input-affix">
                  <input
                    id={`product-price-${product.id}`}
                    className="input"
                    type="number"
                    min={0}
                    step={10000}
                    value={product.price || ''}
                    placeholder="0"
                    onChange={(e) => onChange({ price: Number(e.target.value) })}
                  />
                  <span className="input-affix-suffix">VND</span>
                </div>
              </Field>
              <Field label="Quantity Available" htmlFor={`product-quantity-${product.id}`}>
                <input
                  id={`product-quantity-${product.id}`}
                  className="input"
                  type="number"
                  min={0}
                  value={product.quantity || ''}
                  placeholder="0"
                  onChange={(e) => onChange({ quantity: Number(e.target.value) })}
                />
              </Field>
              <Field label="Product Reference URL" className="span-2" htmlFor={`product-url-${product.id}`}>
                <div className="input-with-icon">
                  <Link2 size={15} />
                  <input
                    id={`product-url-${product.id}`}
                    className="input"
                    type="url"
                    value={product.referenceUrl}
                    placeholder="https://your-store.com/product"
                    onChange={(e) => onChange({ referenceUrl: e.target.value })}
                  />
                </div>
              </Field>
              <Field label="Additional Notes" optional className="span-2" htmlFor={`product-notes-${product.id}`}>
                <textarea
                  id={`product-notes-${product.id}`}
                  className="textarea"
                  rows={2}
                  value={product.notes}
                  placeholder="Packing notes, shipping details or usage guidance..."
                  onChange={(e) => onChange({ notes: e.target.value })}
                />
              </Field>
            </div>
          </div>
        </div>
      )}
    </article>
  )
}

export function ProductsSection({ campaign, update }: SectionProps) {
  const addProduct = () => {
    const product: Product = {
      id: uid('prod'),
      name: '',
      category: '',
      description: '',
      price: 0,
      quantity: 1,
      referenceUrl: '',
      notes: '',
    }
    update({ products: [...campaign.products, product] })
  }

  const changeProduct = (id: string, patch: Partial<Product>) => {
    update({ products: campaign.products.map((p) => (p.id === id ? { ...p, ...patch } : p)) })
  }

  const removeProduct = (id: string) => {
    update({ products: campaign.products.filter((p) => p.id !== id) })
  }

  return (
    <SectionWrap
      id="products"
      index="02"
      title="Products & Services"
      description="Show creators exactly what they will be promoting."
      aside={
        <span className="count-pill">
          <Package size={13} /> {campaign.products.length} {campaign.products.length === 1 ? 'product' : 'products'}
        </span>
      }
    >
      {campaign.products.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon"><Package size={19} /></span>
          <h4>No products yet</h4>
          <p>Add the products or services you want creators to promote. You can add more than one.</p>
          <button type="button" className="btn btn-secondary btn-sm" onClick={addProduct} style={{ marginTop: 10 }}>
            <Plus size={15} /> Add product
          </button>
        </div>
      ) : (
        <div className="product-list">
          {campaign.products.map((product, index) => (
            <ProductCard
              key={product.id}
              product={product}
              index={index}
              onChange={(patch) => changeProduct(product.id, patch)}
              onRemove={() => removeProduct(product.id)}
            />
          ))}
          <button type="button" className="add-row-btn" onClick={addProduct}>
            <span className="add-row-icon"><Plus size={15} /></span>
            Add another product
            <span className="add-row-hint">Show creators the full range</span>
          </button>
        </div>
      )}
    </SectionWrap>
  )
}
