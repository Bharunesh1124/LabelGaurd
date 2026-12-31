import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Edit3, Package, Plus, Save, X } from 'lucide-react';
import { Product, ScreenId } from '../types';
import { api } from '../api';

interface Props {
  onNavigate: (screen: ScreenId) => void;
}

const emptyProduct: Product = {
  sku: '',
  name: '',
  item_type: 'Syringe / Injection Pen',
  device_class: 'Class IIb',
  gtin: '08901234560093',
  lot_number: 'LOT2026D01',
  expiry_date: '2029-06-30',
  storage_temp: '25°C',
  dimensions: '2.5 mm x 15 mm',
  sterilization: 'STERILE | EO',
  ce_notified_body: 'CE 0123',
  markets: ['EU', 'US'],
  languages: ['EN', 'DE', 'FR'],
};

export const WarehouseScreen: React.FC<Props> = ({ onNavigate }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [editing, setEditing] = useState<Product | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadProducts = async () => {
    try {
      const list = await api.products();
      setProducts(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load warehouse catalog');
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    setStatusMsg(null);
    try {
      if (isNew) {
        await api.createProduct(editing);
        setStatusMsg(`Created ${editing.sku} in Warehouse PLM & logged to Audit Trail.`);
      } else {
        await api.updateProduct(editing.sku, editing);
        setStatusMsg(`Updated ${editing.sku} in Warehouse PLM & logged to Audit Trail.`);
      }
      setEditing(null);
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 lg:px-8 py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-block px-3 py-1 rounded-full bg-[#F3F4F6] border border-[#E5E7EB] micro-tag text-[#2E477D] mb-2">
            PLM & ERP WAREHOUSE MASTER
          </span>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-[-0.025em] text-[#111827]">
            Warehouse & Medical Device Catalog
          </h1>
          <p className="text-sm text-[#4B5563] mt-1">
            Single source of truth for SKU specs, GS1 GTINs, active LOTs, storage limits, and target markets. Every edit is audit-logged.
          </p>
        </div>

        <button
          onClick={() => {
            setIsNew(true);
            setEditing({ ...emptyProduct });
            setError(null);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-[#2E477D] text-white text-sm font-medium hover:bg-[#143065]"
        >
          <Plus className="w-4 h-4" />
          <span>Add Device SKU</span>
        </button>
      </div>

      {statusMsg && (
        <div className="p-3 rounded border border-emerald-200 bg-emerald-50 text-sm text-emerald-800">{statusMsg}</div>
      )}
      {error && (
        <div className="p-3 rounded border border-red-200 bg-red-50 text-sm text-red-700">{error}</div>
      )}

      {/* Edit / Add Form Card */}
      {editing && (
        <form onSubmit={handleSave} className="bg-[#F9FAFB] border border-[#2E477D] rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-3">
            <span className="micro-tag text-[#143065]">
              {isNew ? 'REGISTER NEW WAREHOUSE SKU' : `EDITING WAREHOUSE RECORD: ${editing.sku}`}
            </span>
            <button type="button" onClick={() => setEditing(null)} className="text-[#6B7280] hover:text-[#111827]">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="text-xs font-medium text-[#374151]">SKU / REF</label>
              <input
                required
                disabled={!isNew}
                value={editing.sku}
                onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
                placeholder="SKU-XX-001"
                className="mt-1 w-full rounded border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-mono-code disabled:bg-[#F3F4F6]"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#374151]">Device Name</label>
              <input
                required
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                placeholder="CardioStent Pro"
                className="mt-1 w-full rounded border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#374151]">Item Type</label>
              <select
                value={editing.item_type}
                onChange={(e) => setEditing({ ...editing, item_type: e.target.value })}
                className="mt-1 w-full rounded border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
              >
                <option>Surgical Implant</option>
                <option>Surgical Catheter</option>
                <option>Syringe / Injection Pen</option>
                <option>Glucose / Diagnostic</option>
                <option>Vaccine Vial (Cold-Chain)</option>
                <option>Oral Tablets / Blister</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-[#374151]">Risk Class</label>
              <select
                value={editing.device_class}
                onChange={(e) => setEditing({ ...editing, device_class: e.target.value })}
                className="mt-1 w-full rounded border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
              >
                <option>Class I</option>
                <option>Class IIa</option>
                <option>Class IIb</option>
                <option>Class III</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-medium text-[#374151]">GS1 GTIN (14-digit)</label>
              <input
                required
                value={editing.gtin}
                onChange={(e) => setEditing({ ...editing, gtin: e.target.value })}
                className="mt-1 w-full rounded border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-mono-code"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#374151]">LOT Number</label>
              <input
                required
                value={editing.lot_number}
                onChange={(e) => setEditing({ ...editing, lot_number: e.target.value })}
                className="mt-1 w-full rounded border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-mono-code"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#374151]">Expiry Date (YYYY-MM-DD)</label>
              <input
                required
                value={editing.expiry_date}
                onChange={(e) => setEditing({ ...editing, expiry_date: e.target.value })}
                className="mt-1 w-full rounded border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-mono-code"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#374151]">Storage Temp</label>
              <input
                required
                value={editing.storage_temp}
                onChange={(e) => setEditing({ ...editing, storage_temp: e.target.value })}
                className="mt-1 w-full rounded border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#374151]">Dimensions</label>
              <input
                required
                value={editing.dimensions}
                onChange={(e) => setEditing({ ...editing, dimensions: e.target.value })}
                className="mt-1 w-full rounded border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#374151]">Sterilization</label>
              <input
                required
                value={editing.sterilization}
                onChange={(e) => setEditing({ ...editing, sterilization: e.target.value })}
                className="mt-1 w-full rounded border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#374151]">CE Notified Body</label>
              <input
                required
                value={editing.ce_notified_body}
                onChange={(e) => setEditing({ ...editing, ce_notified_body: e.target.value })}
                className="mt-1 w-full rounded border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#374151]">Markets (comma-separated)</label>
              <input
                value={editing.markets.join(', ')}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    markets: e.target.value.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean),
                  })
                }
                className="mt-1 w-full rounded border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#374151]">Languages (comma-separated)</label>
              <input
                value={editing.languages.join(', ')}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    languages: e.target.value.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean),
                  })
                }
                className="mt-1 w-full rounded border border-[#E5E7EB] bg-white px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="px-4 py-2 rounded border border-[#E5E7EB] bg-white text-xs font-medium text-[#374151]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#2E477D] text-white text-xs font-medium hover:bg-[#143065] disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save to Warehouse PLM'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Warehouse Product Table */}
      <div className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
          <span className="micro-tag text-[#2E477D] flex items-center gap-1.5">
            <Package className="w-3.5 h-3.5" /> ACTIVE MEDICAL DEVICE INVENTORY ({products.length} SKUs)
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F9FAFB] border-b border-[#E5E7EB] micro-tag text-[#6B7280]">
                <th className="py-3 px-4">SKU / Name</th>
                <th className="py-3 px-4">Item Type & Risk</th>
                <th className="py-3 px-4">GS1 GTIN / LOT / EXP</th>
                <th className="py-3 px-4">Temp & Spec</th>
                <th className="py-3 px-4">Markets (Rules)</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-xs">
              {products.map((p) => {
                const marketRuleHint: Record<string, string> = {
                  EU: 'EU (EU MDR)',
                  US: 'US (FDA 21 CFR)',
                  JP: 'JP (PMDA)',
                  CN: 'CN (NMPA)',
                };
                return (
                <tr key={p.sku} className="hover:bg-[#FAFAFA]">
                  <td className="py-3.5 px-4">
                    <div className="font-semibold text-[#111827]">{p.name}</div>
                    <div className="font-mono-code text-[11px] text-[#2E477D]">{p.sku}</div>
                  </td>
                  <td className="py-3.5 px-4 space-y-1">
                    <div className="font-medium text-[#111827]">{p.item_type}</div>
                    <span className="inline-block px-2 py-0.5 rounded-full bg-[#F1F3FF] border border-[#DCE2F7] text-[10px] font-semibold text-[#143065]">
                      {p.device_class}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono-code text-[11px] space-y-0.5">
                    <div>GTIN: {p.gtin}</div>
                    <div className="text-[#4B5563]">
                      {p.lot_number} • EXP {p.expiry_date}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 space-y-0.5">
                    <div className="font-semibold text-[#143065]">Max {p.storage_temp}</div>
                    <div className="text-[#4B5563]">
                      {p.sterilization} • {p.ce_notified_body}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 space-y-1">
                    <div className="flex flex-wrap gap-1">
                      {p.markets.map((m) => (
                        <span key={m} className="px-1.5 py-0.5 rounded bg-[#F3F4F6] border border-[#E5E7EB] text-[10px] font-semibold">
                          {marketRuleHint[m] || m}
                        </span>
                      ))}
                    </div>
                    <div className="text-[11px] text-[#6B7280]">Langs: {p.languages.join(', ')}</div>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        onClick={() => {
                          setIsNew(false);
                          setEditing({ ...p });
                          setError(null);
                          setStatusMsg(null);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#E5E7EB] text-xs font-medium text-[#111827] hover:border-[#2E477D]"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                      <button
                        onClick={() => onNavigate('intake')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#2E477D] text-white text-xs font-medium hover:bg-[#143065]"
                      >
                        <span>ECO</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
