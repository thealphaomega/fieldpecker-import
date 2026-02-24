import { useState, useEffect, useCallback } from 'react';
import { X, Download, Search, Users, AlertCircle, Loader2 } from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { useToast } from '../../contexts/ToastContext';
import * as XLSX from 'xlsx';

interface UnsupervisedCustomersModalProps {
  isOpen: boolean;
  onClose: () => void;
  cycleNumber: number;
  orgId: string;
  startDate: string;
  endDate: string;
}

interface UnsupervisedCustomer {
  id: string;
  customer_code: string;
  customer_name: string;
  region_name?: string;
  branch_name?: string;
  phone?: string;
  email?: string;
}

const ITEMS_PER_PAGE = 50;

export function UnsupervisedCustomersModal({
  isOpen,
  onClose,
  cycleNumber,
  orgId,
  startDate,
  endDate
}: UnsupervisedCustomersModalProps) {
  const { showSuccess, showError } = useToast();
  const [customers, setCustomers] = useState<UnsupervisedCustomer[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.ceil(totalCount / ITEMS_PER_PAGE);

  useEffect(() => {
    if (isOpen) {
      setSearchTerm('');
      setDebouncedSearch('');
      setCurrentPage(1);
    }
  }, [isOpen]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    if (isOpen) {
      loadPage(currentPage, debouncedSearch);
    }
  }, [isOpen, currentPage, debouncedSearch, cycleNumber, startDate, endDate]);

  const loadPage = useCallback(async (page: number, search: string) => {
    setLoading(true);
    try {
      const offset = (page - 1) * ITEMS_PER_PAGE;

      const { data, error } = await supabase.rpc('get_unsupervised_customers_paginated', {
        p_org_id: orgId,
        p_cycle_number: cycleNumber,
        p_start_date: startDate,
        p_end_date: endDate,
        p_search: search,
        p_limit: ITEMS_PER_PAGE,
        p_offset: offset
      });

      if (error) throw error;

      const rows = data || [];
      const count = rows.length > 0 ? Number(rows[0].total_count) : 0;

      setCustomers(rows.map((r: any) => ({
        id: r.id,
        customer_code: r.customer_code,
        customer_name: r.customer_name,
        region_name: r.region_name,
        branch_name: r.branch_name,
        phone: r.phone,
        email: r.email
      })));
      setTotalCount(count);
    } catch (error) {
      console.error('Error loading unsupervised customers:', error);
      showError('Failed to load unsupervised customers');
    } finally {
      setLoading(false);
    }
  }, [orgId, cycleNumber, startDate, endDate]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const { data, error } = await supabase.rpc('get_unsupervised_customers_export', {
        p_org_id: orgId,
        p_cycle_number: cycleNumber,
        p_start_date: startDate,
        p_end_date: endDate
      });

      if (error) throw error;

      const rows = (data || []) as any[];

      if (rows.length === 0) {
        showError('No customers to export');
        return;
      }

      const exportData = rows.map((c: any) => ({
        'Customer Code': c.customer_code,
        'Customer Name': c.customer_name,
        'Region': c.region_name || '',
        'Branch': c.branch_name || '',
        'Phone': c.phone || '',
        'Email': c.email || ''
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, `Cycle ${cycleNumber} Unsupervised`);

      const fileName = `unsupervised_customers_cycle_${cycleNumber}_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, fileName);

      showSuccess(`Exported ${rows.length.toLocaleString()} unsupervised customers for Cycle ${cycleNumber}`);
    } catch (error) {
      console.error('Error exporting unsupervised customers:', error);
      showError('Failed to export unsupervised customers');
    } finally {
      setExporting(false);
    }
  };

  if (!isOpen) return null;

  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-6xl w-full max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <Users className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-slate-800">
                Unsupervised Customers - Cycle {cycleNumber}
              </h2>
              <p className="text-sm text-slate-600 mt-0.5">
                Active customers without form submissions in this cycle
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-6 border-b border-slate-200">
          <div className="flex items-center gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="text"
                placeholder="Search by customer name, code, region, or branch..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              />
            </div>
            <button
              onClick={handleExport}
              disabled={totalCount === 0 || exporting}
              className="px-4 py-2.5 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 whitespace-nowrap"
            >
              {exporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              {exporting ? 'Exporting...' : `Export All (${totalCount.toLocaleString()})`}
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-center">
                <div className="w-12 h-12 border-4 border-teal-200 border-t-teal-600 rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-slate-600">Loading...</p>
              </div>
            </div>
          ) : customers.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64">
              <AlertCircle className="w-16 h-16 text-slate-300 mb-4" />
              <p className="text-lg font-medium text-slate-600">
                {searchTerm ? 'No customers found matching your search' : 'All customers supervised in this cycle'}
              </p>
              <p className="text-sm text-slate-500 mt-2">
                {searchTerm ? 'Try adjusting your search criteria' : 'Every active customer has at least one form submission'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Customer Code
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Customer Name
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Region
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Branch
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      Phone
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {customers.map((customer) => (
                    <tr key={customer.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3 text-sm font-medium text-slate-800">
                        {customer.customer_code}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-800">
                        {customer.customer_name}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-600">
                        {customer.region_name || '-'}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-600">
                        {customer.branch_name || '-'}
                      </td>
                      <td className="px-4 py-3 text-sm text-slate-600">
                        {customer.phone || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 bg-slate-50">
          <div className="flex items-center justify-between">
            <div className="text-sm text-slate-600">
              {totalCount > 0
                ? `Showing ${startIndex + 1}-${Math.min(startIndex + ITEMS_PER_PAGE, totalCount)} of ${totalCount.toLocaleString()}`
                : 'No results'
              }
            </div>
            <div className="flex items-center gap-2">
              {totalPages > 1 && (
                <>
                  <button
                    onClick={() => setCurrentPage(1)}
                    disabled={currentPage === 1 || loading}
                    className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    First
                  </button>
                  <button
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    disabled={currentPage === 1 || loading}
                    className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Previous
                  </button>
                  <span className="px-3 py-1.5 text-sm text-slate-700">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    disabled={currentPage === totalPages || loading}
                    className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Next
                  </button>
                  <button
                    onClick={() => setCurrentPage(totalPages)}
                    disabled={currentPage === totalPages || loading}
                    className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg hover:bg-slate-100 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    Last
                  </button>
                </>
              )}
              <button
                onClick={onClose}
                className="px-4 py-2 text-slate-700 hover:bg-slate-200 rounded-lg transition-colors ml-4"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
