import React, { useState, useEffect } from 'react';
import { X, AlertCircle, ClipboardCheck, Building2, MapPin } from 'lucide-react';
import { IssueService } from '../../lib/issues/issue-service';
import { supabase } from '../../lib/supabase/client';
import type { IssueCategory, IssuePriority } from '../../lib/issues/types';

interface CreateIssueModalProps {
  orgId: string;
  onClose: () => void;
  onSuccess: () => void;
}

export function CreateIssueModal({ orgId, onClose, onSuccess }: CreateIssueModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [actionTaken, setActionTaken] = useState('');
  const [priority, setPriority] = useState<IssuePriority>('medium');
  const [categoryId, setCategoryId] = useState('');
  const [assignedTo, setAssignedTo] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [categories, setCategories] = useState<IssueCategory[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [userRole, setUserRole] = useState('');
  const [currentUserId, setCurrentUserId] = useState('');
  const [branchSupervisorId, setBranchSupervisorId] = useState('');

  const [customerCode, setCustomerCode] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [territory, setTerritory] = useState('');
  const [subTerritory, setSubTerritory] = useState('');
  const [territories, setTerritories] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);

  const isAdmin = ['super_admin', 'client_admin', 'back_office_manager', 'bsm'].includes(userRole);
  const selectedCategory = categories.find(c => c.id === categoryId);
  const isIncompleteKYC = selectedCategory?.name?.toLowerCase().includes('incomplete kyc');

  useEffect(() => {
    loadCategories();
    loadUsers();
    loadUserInfo();
    loadTerritories();
    loadCustomers();
  }, []);

  useEffect(() => {
    if (categoryId && !isAdmin) {
      setAssignedTo(branchSupervisorId);
    }
  }, [categoryId, branchSupervisorId, isAdmin]);

  useEffect(() => {
    if (customerId) {
      const customer = customers.find(c => c.id === customerId);
      if (customer) {
        setCustomerCode(customer.customer_code || '');
        setTerritory(customer.territory_id || '');
        setSubTerritory(customer.sub_territory_id || '');
      }
    } else {
      setCustomerCode('');
      setTerritory('');
      setSubTerritory('');
    }
  }, [customerId, customers]);

  const loadCategories = async () => {
    const data = await IssueService.getCategories(orgId);
    setCategories(data);
  };

  const loadUsers = async () => {
    const { data } = await supabase
      .from('users')
      .select('id, full_name, email')
      .eq('org_id', orgId)
      .order('full_name');

    if (data) {
      setUsers(data);
    }
  };

  const loadUserInfo = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    setCurrentUserId(user.id);

    const { data: userData } = await supabase
      .from('users')
      .select('role:roles(name), branch_id')
      .eq('id', user.id)
      .maybeSingle();

    if (userData) {
      const roleName = (userData.role as any)?.name || '';
      setUserRole(roleName);

      if (userData.branch_id) {
        const { data: supervisors } = await supabase
          .from('users')
          .select('id, role:roles(name)')
          .eq('org_id', orgId)
          .eq('branch_id', userData.branch_id);

        if (supervisors) {
          const bsm = supervisors.find(s => (s.role as any)?.name === 'bsm');
          if (bsm) {
            setBranchSupervisorId(bsm.id);
            if (!isAdmin) {
              setAssignedTo(bsm.id);
            }
          }
        }
      }
    }
  };

  const loadTerritories = async () => {
    const { data } = await supabase
      .from('territories')
      .select('id, name, code, parent_id')
      .eq('org_id', orgId)
      .eq('is_active', true)
      .order('name');

    if (data) {
      setTerritories(data);
    }
  };

  const loadCustomers = async () => {
    const { data } = await supabase
      .from('customers')
      .select('id, customer_name, customer_code, territory_id, sub_territory_id')
      .eq('org_id', orgId)
      .eq('is_active', true)
      .order('customer_name');

    if (data) {
      setCustomers(data);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!actionTaken.trim()) {
      setError('Action Taken is required. Please describe what steps you have performed regarding this issue.');
      return;
    }

    if (isIncompleteKYC) {
      if (!customerId && !customerCode) {
        setError('Either Customer or Customer Code is required for Incomplete KYC issues.');
        return;
      }
      if (!territory) {
        setError('Territory is required for Incomplete KYC issues.');
        return;
      }
    }

    setLoading(true);

    try {
      const metadata: any = {};

      if (isIncompleteKYC) {
        metadata.incomplete_kyc = {
          customer_code: customerCode || (customers.find(c => c.id === customerId)?.customer_code),
          territory_id: territory,
          territory_name: territories.find(t => t.id === territory)?.name,
          sub_territory_id: subTerritory || null,
          sub_territory_name: subTerritory ? territories.find(t => t.id === subTerritory)?.name : null
        };
      }

      await IssueService.createIssue(orgId, {
        title,
        description,
        action_taken: actionTaken,
        priority,
        category_id: categoryId || undefined,
        assigned_to: assignedTo || undefined,
        customer_id: customerId || undefined,
        due_date: dueDate || undefined,
        metadata
      });

      onSuccess();
    } catch (err) {
      setError('Failed to create issue. Please try again.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto animate-in slide-in-from-bottom-4 duration-300">
        <div className="sticky top-0 bg-gradient-to-r from-emerald-600 to-emerald-700 p-6 flex items-center justify-between rounded-t-2xl">
          <h2 className="text-2xl font-bold text-white flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <AlertCircle className="w-5 h-5 text-white" />
            </div>
            Create New Issue
          </h2>
          <button
            onClick={onClose}
            className="text-white/80 hover:text-white transition-colors p-2 hover:bg-white/10 rounded-lg"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="bg-red-50 border-2 border-red-200 text-red-700 px-4 py-3 rounded-xl flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                <AlertCircle className="w-5 h-5 text-red-600" />
              </div>
              <span className="font-medium">{error}</span>
            </div>
          )}

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-3">
              Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="w-full px-4 py-3.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 focus:bg-white transition-all text-slate-800 placeholder:text-slate-400"
              placeholder="Brief description of the issue"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-slate-700 mb-3">
              Description
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full px-4 py-3.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 focus:bg-white transition-all text-slate-800 placeholder:text-slate-400 resize-none"
              placeholder="Provide detailed information about the issue..."
            />
          </div>

          <div className="bg-amber-50 border-2 border-amber-200 rounded-xl p-4">
            <label className="flex items-center gap-2 text-sm font-bold text-amber-800 mb-3">
              <ClipboardCheck className="w-5 h-5" />
              Action Taken <span className="text-red-500">*</span>
            </label>
            <textarea
              value={actionTaken}
              onChange={(e) => setActionTaken(e.target.value)}
              rows={3}
              required
              className="w-full px-4 py-3.5 bg-white border-2 border-amber-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all text-slate-800 placeholder:text-slate-400 resize-none"
              placeholder="Describe what steps you have already performed regarding this issue (e.g., 'Attempted to restart the system, checked error logs, contacted vendor support')"
            />
            <p className="mt-2 text-xs text-amber-700">
              This field is mandatory. Document all actions you have taken before reporting this issue.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-3">
                Priority <span className="text-red-500">*</span>
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as IssuePriority)}
                required
                className="w-full px-4 py-3.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 focus:bg-white transition-all text-slate-800 font-medium"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-3">
                Category
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-4 py-3.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 focus:bg-white transition-all text-slate-800 font-medium"
              >
                <option value="">Select category (optional)</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {categories.length === 0 && (
                <p className="mt-1 text-xs text-slate-500">No categories defined. This field is optional.</p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-sm font-bold text-slate-700">
              Customer (optional)
            </label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="w-full px-4 py-3.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 focus:bg-white transition-all text-slate-800 font-medium"
            >
              <option value="">Select Customer (optional)</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.customer_name} ({customer.customer_code})
                </option>
              ))}
            </select>

            {customerId && (() => {
              const customer = customers.find(c => c.id === customerId);
              if (!customer) return null;

              const territoryInfo = territories.find(t => t.id === customer.territory_id);
              const subTerritoryInfo = territories.find(t => t.id === customer.sub_territory_id);

              return (
                <div className="bg-teal-50 border border-teal-200 rounded-xl p-4 space-y-2">
                  <div className="flex items-center gap-2 text-teal-700 mb-2">
                    <Building2 className="w-4 h-4" />
                    <span className="text-xs font-bold uppercase">Customer Details</span>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-teal-600">Customer Code</p>
                      <p className="font-semibold text-teal-900">{customer.customer_code || 'N/A'}</p>
                    </div>
                    <div>
                      <p className="text-xs text-teal-600 flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        Territory
                      </p>
                      <p className="font-semibold text-teal-900">
                        {territoryInfo ? `${territoryInfo.name} (${territoryInfo.code})` : 'N/A'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-teal-600 flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        Sub-Territory
                      </p>
                      <p className="font-semibold text-teal-900">
                        {subTerritoryInfo ? `${subTerritoryInfo.name} (${subTerritoryInfo.code})` : 'N/A'}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-3">
                Assign To
              </label>
              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                disabled={!isAdmin}
                className={`w-full px-4 py-3.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 focus:bg-white transition-all text-slate-800 font-medium ${!isAdmin ? 'opacity-60 cursor-not-allowed' : ''}`}
              >
                <option value="">Unassigned</option>
                {users.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.full_name}
                  </option>
                ))}
              </select>
              {!isAdmin && branchSupervisorId && (
                <p className="mt-1 text-xs text-slate-600">
                  Automatically assigned to your Branch Sales Supervisor
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 mb-3">
                Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-4 py-3.5 bg-slate-50 border-2 border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 focus:bg-white transition-all text-slate-800 font-medium"
              />
            </div>
          </div>

          <div className="flex gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-6 py-3.5 bg-slate-100 text-slate-700 rounded-xl hover:bg-slate-200 transition-all font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-6 py-3.5 bg-gradient-to-r from-emerald-600 to-emerald-700 text-white rounded-xl hover:from-emerald-700 hover:to-emerald-800 transition-all font-semibold shadow-lg shadow-emerald-500/30 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none"
            >
              {loading ? 'Creating...' : 'Create Issue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
