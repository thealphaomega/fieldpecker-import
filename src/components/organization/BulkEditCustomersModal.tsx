import { useState } from 'react';
import { Edit2, MapPin, Phone, X, AlertTriangle, CheckCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import type { Region, Branch } from '../../lib/supabase/types';

interface BulkEditCustomersModalProps {
  selectedCount: number;
  selectedIds: Set<string>;
  orgId: string;
  regions: Region[];
  branches: Branch[];
  onClose: () => void;
  onSuccess: () => void;
}

interface BulkEditFields {
  customer_name: string;
  customer_telephone: string;
  region_id: string;
  branch_id: string;
}

interface FieldToggle {
  customer_name: boolean;
  customer_telephone: boolean;
  region_id: boolean;
  branch_id: boolean;
}

export function BulkEditCustomersModal({
  selectedCount,
  selectedIds,
  orgId,
  regions,
  branches,
  onClose,
  onSuccess,
}: BulkEditCustomersModalProps) {
  const [fields, setFields] = useState<BulkEditFields>({
    customer_name: '',
    customer_telephone: '',
    region_id: '',
    branch_id: '',
  });
  const [enabled, setEnabled] = useState<FieldToggle>({
    customer_name: false,
    customer_telephone: false,
    region_id: false,
    branch_id: false,
  });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  const filteredBranches = fields.region_id
    ? branches.filter(b => b.region_id === fields.region_id)
    : branches;

  const enabledCount = Object.values(enabled).filter(Boolean).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (enabledCount === 0) return;

    setLoading(true);
    setResult(null);

    try {
      const updates: Record<string, any> = {};

      if (enabled.customer_telephone) {
        updates.customer_telephone = fields.customer_telephone || null;
      }
      if (enabled.region_id) {
        updates.region_id = fields.region_id || null;
        if (!fields.region_id) {
          updates.branch_id = null;
        }
      }
      if (enabled.branch_id) {
        updates.branch_id = fields.branch_id || null;
      }

      if (enabled.customer_name && !fields.customer_name.trim()) {
        setResult({ success: false, message: 'Customer name cannot be empty when enabled.' });
        setLoading(false);
        return;
      }

      if (enabled.customer_name) {
        updates.customer_name = fields.customer_name.trim();
      }

      if (Object.keys(updates).length === 0) {
        setResult({ success: false, message: 'No fields to update.' });
        setLoading(false);
        return;
      }

      const ids = Array.from(selectedIds);
      const BATCH_SIZE = 200;
      let totalUpdated = 0;

      for (let i = 0; i < ids.length; i += BATCH_SIZE) {
        const batch = ids.slice(i, i + BATCH_SIZE);
        const { error, count } = await supabase
          .from('customers')
          .update(updates)
          .in('id', batch)
          .eq('org_id', orgId);

        if (error) throw error;
        totalUpdated += count || batch.length;
      }

      setResult({
        success: true,
        message: `Successfully updated ${totalUpdated} customer${totalUpdated !== 1 ? 's' : ''}.`,
      });

      setTimeout(() => {
        onSuccess();
        onClose();
      }, 1200);
    } catch (error: any) {
      setResult({ success: false, message: error.message || 'An error occurred during the update.' });
    } finally {
      setLoading(false);
    }
  };

  const toggleField = (field: keyof FieldToggle) => {
    setEnabled(prev => {
      const next = { ...prev, [field]: !prev[field] };
      if (field === 'region_id' && !next.region_id) {
        next.branch_id = false;
        setFields(f => ({ ...f, region_id: '', branch_id: '' }));
      }
      return next;
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between p-5 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#015324]/10 rounded-lg flex items-center justify-center">
              <Edit2 className="w-5 h-5 text-[#015324]" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800">Bulk Edit Customers</h3>
              <p className="text-sm text-slate-500">
                Updating {selectedCount} selected customer{selectedCount !== 1 ? 's' : ''}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-3">
            Toggle the fields you want to update. Only enabled fields will be applied to all selected customers.
          </p>

          <FieldRow
            label="Customer Name"
            enabled={enabled.customer_name}
            onToggle={() => toggleField('customer_name')}
          >
            <input
              type="text"
              value={fields.customer_name}
              onChange={(e) => setFields({ ...fields, customer_name: e.target.value })}
              disabled={!enabled.customer_name}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-[#015324] focus:border-transparent disabled:bg-slate-50 disabled:text-slate-400"
              placeholder="New name for all selected"
            />
          </FieldRow>

          <FieldRow
            label="Telephone"
            icon={<Phone className="w-3.5 h-3.5" />}
            enabled={enabled.customer_telephone}
            onToggle={() => toggleField('customer_telephone')}
          >
            <input
              type="tel"
              value={fields.customer_telephone}
              onChange={(e) => setFields({ ...fields, customer_telephone: e.target.value })}
              disabled={!enabled.customer_telephone}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-[#015324] focus:border-transparent disabled:bg-slate-50 disabled:text-slate-400"
              placeholder="+254712345678"
            />
          </FieldRow>

          <FieldRow
            label="Territory"
            icon={<MapPin className="w-3.5 h-3.5" />}
            enabled={enabled.region_id}
            onToggle={() => toggleField('region_id')}
          >
            <select
              value={fields.region_id}
              onChange={(e) => setFields({ ...fields, region_id: e.target.value, branch_id: '' })}
              disabled={!enabled.region_id}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-[#015324] focus:border-transparent disabled:bg-slate-50 disabled:text-slate-400"
            >
              <option value="">-- Clear Territory --</option>
              {regions.map(r => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </FieldRow>

          <FieldRow
            label="Sub-Territory"
            icon={<MapPin className="w-3.5 h-3.5" />}
            enabled={enabled.branch_id}
            onToggle={() => toggleField('branch_id')}
            disabled={!enabled.region_id}
          >
            <select
              value={fields.branch_id}
              onChange={(e) => setFields({ ...fields, branch_id: e.target.value })}
              disabled={!enabled.branch_id || !fields.region_id}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-[#015324] focus:border-transparent disabled:bg-slate-50 disabled:text-slate-400"
            >
              <option value="">-- Clear Sub-Territory --</option>
              {filteredBranches.map(b => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </FieldRow>

          {result && (
            <div className={`flex items-center gap-3 p-3 rounded-lg border text-sm ${
              result.success
                ? 'bg-green-50 border-green-200 text-green-700'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}>
              {result.success
                ? <CheckCircle className="w-4 h-4 flex-shrink-0" />
                : <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              }
              {result.message}
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors font-medium text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || enabledCount === 0 || !!result?.success}
              className="flex-1 px-4 py-2.5 bg-[#015324] text-white rounded-lg hover:bg-[#014a20] transition-colors font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Updating...
                </span>
              ) : (
                `Update ${selectedCount} Customer${selectedCount !== 1 ? 's' : ''}`
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function FieldRow({
  label,
  icon,
  enabled,
  onToggle,
  disabled,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  enabled: boolean;
  onToggle: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`rounded-lg border p-3 transition-colors ${
      enabled ? 'border-[#015324]/30 bg-[#015324]/5' : 'border-slate-200 bg-white'
    } ${disabled ? 'opacity-50' : ''}`}>
      <div className="flex items-center justify-between mb-2">
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          {icon}
          {label}
        </label>
        <button
          type="button"
          onClick={onToggle}
          disabled={disabled}
          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
            enabled ? 'bg-[#015324]' : 'bg-slate-300'
          } ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
              enabled ? 'translate-x-[18px]' : 'translate-x-[3px]'
            }`}
          />
        </button>
      </div>
      {children}
    </div>
  );
}
