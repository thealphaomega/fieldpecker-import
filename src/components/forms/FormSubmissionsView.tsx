import { useState, useEffect } from 'react';
import { FileText, Eye, Check, X, Clock, User, Search, MapPin, Shield, ChevronRight, ChevronLeft, ChevronsLeft, ChevronsRight, Download, Maximize2, Trash2, RotateCcw } from 'lucide-react';
import type { FormSubmission, Form } from '../../lib/forms/types';
import { FormService } from '../../lib/forms/form-service';
import { formatDistanceToNow } from '../../lib/utils/date-utils';
import { supabase } from '../../lib/supabase/client';
import { useToast } from '../../contexts/ToastContext';

interface FormSubmissionsViewProps {
  orgId: string;
  filters: {
    form_id: string;
    status: string;
    start_date: string;
    end_date: string;
    region_id: string;
    branch_id: string;
    supervisor_code?: string;
    cycle_number?: string;
  };
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  searchTrigger: number;
  includeRejected?: boolean;
  userRole?: string;
}

function formatTimestamp(ts: string): string {
  const d = new Date(ts);
  if (isNaN(d.getTime())) return ts;
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();
  const hours = String(d.getUTCHours()).padStart(2, '0');
  const minutes = String(d.getUTCMinutes()).padStart(2, '0');
  const seconds = String(d.getUTCSeconds()).padStart(2, '0');
  return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
}

export function FormSubmissionsView({
  orgId,
  filters,
  sortBy,
  sortOrder,
  searchTrigger,
  includeRejected = false,
  userRole = ''
}: FormSubmissionsViewProps) {
  const { showError, showWarning, showSuccess } = useToast();
  const [submissions, setSubmissions] = useState<FormSubmission[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [forms, setForms] = useState<Form[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedSubmission, setSelectedSubmission] = useState<FormSubmission | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewAction, setReviewAction] = useState<'approved' | 'rejected'>('approved');
  const [rejectionReason, setRejectionReason] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviewerInfo, setReviewerInfo] = useState<Map<string, any>>(new Map());
  const [lightboxImage, setLightboxImage] = useState<{ src: string; name?: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FormSubmission | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reversing, setReversing] = useState(false);

  const isClientAdmin = userRole === 'client_admin';
  const totalPages = Math.ceil(totalCount / pageSize);

  useEffect(() => {
    loadForms();
  }, [orgId]);

  useEffect(() => {
    if (searchTrigger > 0) {
      setCurrentPage(1);
    }
  }, [searchTrigger, filters.start_date, filters.end_date, filters.form_id, filters.status, filters.region_id, filters.branch_id, filters.supervisor_code, filters.cycle_number, includeRejected]);

  useEffect(() => {
    if (searchTrigger > 0) {
      loadSubmissions();
    }
  }, [currentPage, pageSize, sortBy, sortOrder, searchTrigger, filters.start_date, filters.end_date, filters.form_id, filters.status, filters.region_id, filters.branch_id, filters.supervisor_code, filters.cycle_number, includeRejected]);

  const loadForms = async () => {
    try {
      const data = await FormService.listForms(orgId);
      setForms(data);
    } catch (error) {
      console.error('Error loading forms:', error);
    }
  };

  const loadSubmissions = async () => {
    setLoading(true);
    try {
      const result = await FormService.getSubmissions({
        ...filters,
        excludeRejected: !includeRejected,
        page: currentPage,
        pageSize,
        sortBy,
        sortOrder,
      });
      setSubmissions(result.data);
      setTotalCount(result.count);

      const reviewerIds = [
        ...new Set(result.data
          .map(s => [s.approved_by, s.rejected_by])
          .flat()
          .filter(Boolean) as string[])
      ];
      if (reviewerIds.length > 0) {
        await loadReviewers(reviewerIds);
      }
    } catch (error) {
      console.error('Error loading submissions:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadReviewers = async (reviewerIds: string[]) => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('id, full_name, email')
        .in('id', reviewerIds);

      if (error) throw error;

      const reviewerMap = new Map();
      data?.forEach(reviewer => {
        reviewerMap.set(reviewer.id, reviewer);
      });
      setReviewerInfo(reviewerMap);
    } catch (error) {
      console.error('Error loading reviewers:', error);
    }
  };

  const handleDownloadImage = async (src: string, filename?: string) => {
    try {
      const response = await fetch(src);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename || 'image.jpg';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      const a = document.createElement('a');
      a.href = src;
      a.download = filename || 'image.jpg';
      a.target = '_blank';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }
  };

  const handleDeleteSubmission = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const success = await FormService.deleteSubmission(deleteTarget.id);
      if (success) {
        setTotalCount(prev => Math.max(0, prev - 1));
        await loadSubmissions();
        showSuccess('Form submission deleted');
      } else {
        showError('Failed to delete submission');
      }
    } catch (error) {
      console.error('Error deleting submission:', error);
      showError('Failed to delete submission');
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  const handleViewSubmission = (submission: FormSubmission) => {
    setSelectedSubmission(submission);
    setReviewNotes('');
    setRejectionReason('');
    setReviewAction('approved');
    setShowReviewModal(true);
  };

  const handleReview = async () => {
    if (!selectedSubmission) return;

    if (reviewAction === 'rejected' && !rejectionReason.trim()) {
      showWarning('Rejection Reason Required', 'Please provide a reason for rejecting this submission');
      return;
    }

    setSubmitting(true);
    try {
      let result;
      if (reviewAction === 'approved') {
        result = await FormService.approveSubmission(selectedSubmission.id, reviewNotes);
      } else {
        result = await FormService.rejectSubmission(selectedSubmission.id, rejectionReason);
      }

      if (!result.success) {
        showError('Review Failed', result.error || 'Failed to review submission');
        setSubmitting(false);
        return;
      }

      setShowReviewModal(false);
      setSelectedSubmission(null);
      setRejectionReason('');
      setReviewNotes('');
      showSuccess(
        reviewAction === 'approved' ? 'Submission Approved' : 'Submission Rejected',
        `The submission has been successfully ${reviewAction === 'approved' ? 'approved' : 'rejected'}`
      );
      loadSubmissions();
    } catch (error) {
      console.error('Error reviewing submission:', error);
      showError('Review Failed', 'Failed to review submission. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReverse = async () => {
    if (!selectedSubmission) return;
    setReversing(true);
    try {
      const result = await FormService.reverseSubmission(selectedSubmission.id);
      if (!result.success) {
        showError('Reverse Failed', result.error || 'Failed to reverse submission decision');
        return;
      }
      setShowReviewModal(false);
      setSelectedSubmission(null);
      showSuccess('Decision Reversed', 'The submission has been reset to pending and can be reviewed again.');
      loadSubmissions();
    } catch (error) {
      console.error('Error reversing submission:', error);
      showError('Reverse Failed', 'Failed to reverse submission decision. Please try again.');
    } finally {
      setReversing(false);
    }
  };

  const handleExport = async () => {
    try {
      if (!filters.form_id) {
        showWarning('Form Required', 'Please select a form to export');
        return;
      }

      const csv = await FormService.exportSubmissionsCSV(filters.form_id, {
        start_date: filters.start_date,
        end_date: filters.end_date
      });

      const blob = new Blob([csv], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `form-submissions-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      showSuccess('Export Complete', 'Submissions have been exported successfully');
    } catch (error) {
      console.error('Error exporting submissions:', error);
      showError('Export Failed', 'Failed to export submissions. Please try again.');
    }
  };

  const getStatusConfig = (status: string) => {
    switch (status) {
      case 'pending':
        return {
          bg: 'bg-amber-50',
          text: 'text-amber-700',
          border: 'border-amber-300',
          icon: <Clock className="w-4 h-4" />,
          label: 'Pending Review'
        };
      case 'approved':
        return {
          bg: 'bg-emerald-50',
          text: 'text-emerald-700',
          border: 'border-emerald-300',
          icon: <Check className="w-4 h-4" />,
          label: 'Approved'
        };
      case 'rejected':
        return {
          bg: 'bg-rose-50',
          text: 'text-rose-700',
          border: 'border-rose-300',
          icon: <X className="w-4 h-4" />,
          label: 'Rejected'
        };
      default:
        return {
          bg: 'bg-slate-50',
          text: 'text-slate-700',
          border: 'border-slate-300',
          icon: <Clock className="w-4 h-4" />,
          label: status
        };
    }
  };

  const selectedForm = forms.find(f => f.id === selectedSubmission?.form_id);

  const filteredSubmissions = submissions.filter(submission => {
    if (!searchTerm) return true;
    const customerName = submission.customer_name || '';
    const customerCode = submission.customer_code || '';
    const form = forms.find(f => f.id === submission.form_id);
    const formTitle = form?.title || '';
    const searchLower = searchTerm.toLowerCase();
    return (
      customerName.toLowerCase().includes(searchLower) ||
      customerCode.toLowerCase().includes(searchLower) ||
      formTitle.toLowerCase().includes(searchLower) ||
      submission.id.toLowerCase().includes(searchLower)
    );
  });

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by customer name, form title, or submission ID..."
              className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#015324] focus:border-[#015324] text-sm"
            />
          </div>
          {!loading && totalCount > 0 && (
            <div className="flex items-center justify-between text-sm flex-wrap gap-2">
              <span className="text-slate-600">
                Showing <span className="font-semibold text-slate-800">
                  {Math.min((currentPage - 1) * pageSize + 1, totalCount)}–{Math.min(currentPage * pageSize, totalCount)}
                </span> of{' '}
                <span className="font-semibold text-slate-800">{totalCount.toLocaleString()}</span> submissions
              </span>
              <div className="flex items-center gap-3">
                {sortBy && (
                  <span className="text-slate-600">
                    Sorted by: <span className="font-semibold text-[#015324]">
                      {sortBy === 'submitted_at' ? 'Submission Date' :
                       sortBy === 'cycle_number' ? 'Cycle Number' :
                       sortBy === 'status' ? 'Status' : sortBy}
                    </span>
                    <span className="ml-1 text-slate-500">({sortOrder === 'asc' ? '↑' : '↓'})</span>
                  </span>
                )}
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">Per page:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                    className="px-2 py-0.5 border border-slate-300 rounded text-sm focus:ring-1 focus:ring-[#015324] focus:border-[#015324]"
                  >
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                    <option value={100}>100</option>
                    <option value={200}>200</option>
                  </select>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="relative">
            <div className="w-16 h-16 border-4 border-slate-200 rounded-full" />
            <div className="absolute inset-0 w-16 h-16 border-4 border-[#015324] border-t-transparent rounded-full animate-spin" />
          </div>
        </div>
      ) : filteredSubmissions.length === 0 ? (
        <div className="text-center py-20 bg-gradient-to-br from-slate-50 to-white rounded-2xl border-2 border-dashed border-slate-300">
          <div className="inline-flex p-6 bg-gradient-to-br from-slate-100 to-slate-200 rounded-2xl mb-6">
            <FileText className="w-16 h-16 text-slate-400" />
          </div>
          {searchTrigger === 0 ? (
            <>
              <h3 className="text-2xl font-bold text-slate-800 mb-2">Ready to Search</h3>
              <p className="text-slate-600 text-lg">Select a date range and click the Search button to view form submissions</p>
            </>
          ) : (
            <>
              <h3 className="text-2xl font-bold text-slate-800 mb-2">No submissions found</h3>
              <p className="text-slate-600 text-lg">Try adjusting your filters or search terms</p>
            </>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-slate-600 uppercase tracking-wider">Form</th>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-slate-600 uppercase tracking-wider">Customer</th>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-slate-600 uppercase tracking-wider">Code</th>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-slate-600 uppercase tracking-wider">Territory</th>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-slate-600 uppercase tracking-wider">Sub-Territory</th>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-slate-600 uppercase tracking-wider">Submitted By</th>
                  <th className="px-3 py-2.5 text-center text-[11px] font-semibold text-slate-600 uppercase tracking-wider">Cycle</th>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-slate-600 uppercase tracking-wider">Status</th>
                  <th className="px-3 py-2.5 text-left text-[11px] font-semibold text-slate-600 uppercase tracking-wider">Submitted</th>
                  <th className="px-3 py-2.5 text-center text-[11px] font-semibold text-slate-600 uppercase tracking-wider"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSubmissions.map((submission) => {
                  const form = forms.find(f => f.id === submission.form_id);
                  const statusConfig = getStatusConfig(submission.status);

                  return (
                    <tr
                      key={submission.id}
                      className="hover:bg-slate-50/80 transition-colors duration-150 cursor-pointer"
                      onClick={() => handleViewSubmission(submission)}
                    >
                      <td className="px-3 py-2">
                        <span className="text-xs font-medium text-slate-800 line-clamp-1">
                          {form?.title || 'Unknown Form'}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className="text-xs font-medium text-slate-800 line-clamp-1">
                          {submission.customer_name || '-'}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className="text-xs text-slate-600 font-mono">
                          {submission.customer_code || '-'}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className="text-xs text-slate-600 line-clamp-1">
                          {submission.territory_name || '-'}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className="text-xs text-slate-600 line-clamp-1">
                          {submission.sub_territory_name || '-'}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className="text-xs text-slate-700 line-clamp-1">
                          {submission.submitter_name || '-'}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-center">
                        <span className="text-xs font-semibold text-slate-700">
                          {submission.cycle_number}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${statusConfig.bg} ${statusConfig.text}`}>
                          {statusConfig.label}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span className="text-xs text-slate-500 whitespace-nowrap">
                          {new Date(submission.submitted_at).toLocaleDateString()} {new Date(submission.submitted_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            onClick={(e) => { e.stopPropagation(); handleViewSubmission(submission); }}
                            className="p-1.5 text-[#015324] hover:bg-[#015324]/10 rounded-md transition-colors"
                            title="View submission"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {isClientAdmin && (
                            <button
                              onClick={(e) => { e.stopPropagation(); setDeleteTarget(submission); }}
                              className="p-1.5 text-red-500 hover:bg-red-50 rounded-md transition-colors"
                              title="Delete submission"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="border-t border-slate-200 px-4 py-3 flex items-center justify-between bg-slate-50">
              <span className="text-sm text-slate-600">
                Page <span className="font-semibold">{currentPage}</span> of <span className="font-semibold">{totalPages}</span>
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage === 1}
                  className="p-1.5 text-slate-600 hover:bg-slate-200 rounded disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  title="First page"
                >
                  <ChevronsLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 text-slate-600 hover:bg-slate-200 rounded disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  title="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let page: number;
                  if (totalPages <= 5) {
                    page = i + 1;
                  } else if (currentPage <= 3) {
                    page = i + 1;
                  } else if (currentPage >= totalPages - 2) {
                    page = totalPages - 4 + i;
                  } else {
                    page = currentPage - 2 + i;
                  }
                  return (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`min-w-[32px] h-8 px-2 rounded text-sm font-medium transition-colors ${
                        page === currentPage
                          ? 'bg-[#015324] text-white'
                          : 'text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {page}
                    </button>
                  );
                })}

                <button
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="p-1.5 text-slate-600 hover:bg-slate-200 rounded disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  title="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={currentPage === totalPages}
                  className="p-1.5 text-slate-600 hover:bg-slate-200 rounded disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  title="Last page"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {showReviewModal && selectedSubmission && selectedForm && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col">
            <div className="bg-gradient-to-r from-[#015324] to-[#014a20] px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FileText className="w-6 h-6 text-white" />
                <div>
                  <h3 className="text-xl font-bold text-white">Form Submission Review</h3>
                  <p className="text-green-100 text-sm">{selectedForm.title}</p>
                </div>
              </div>
              <button
                onClick={() => setShowReviewModal(false)}
                className="p-2 hover:bg-white/20 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-white" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {(selectedSubmission.approved_by || selectedSubmission.rejected_by) && (
                <div className={`p-4 rounded-lg border-2 ${
                  selectedSubmission.approved_by ? 'bg-emerald-50 border-emerald-300' : 'bg-rose-50 border-rose-300'
                }`}>
                  <div className="flex items-start gap-3">
                    <Shield className={`w-5 h-5 mt-0.5 ${
                      selectedSubmission.approved_by ? 'text-emerald-600' : 'text-rose-600'
                    }`} />
                    <div>
                      <p className={`text-sm font-bold ${
                        selectedSubmission.approved_by ? 'text-emerald-900' : 'text-rose-900'
                      }`}>
                        {selectedSubmission.approved_by ? 'Approved' : 'Rejected'} by{' '}
                        {reviewerInfo.get(selectedSubmission.approved_by || selectedSubmission.rejected_by)?.full_name || 'Unknown User'}
                      </p>
                      <p className={`text-xs ${
                        selectedSubmission.approved_by ? 'text-emerald-700' : 'text-rose-700'
                      }`}>
                        {formatDistanceToNow(selectedSubmission.approved_at || selectedSubmission.rejected_at || '')}
                      </p>
                      {selectedSubmission.rejection_reason && (
                        <p className="text-sm text-rose-800 mt-2 font-medium">
                          Reason: {selectedSubmission.rejection_reason}
                        </p>
                      )}
                      {selectedSubmission.review_notes && (
                        <p className="text-sm text-slate-700 mt-2">
                          Notes: {selectedSubmission.review_notes}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <div className="bg-slate-50 rounded-xl border border-slate-200 overflow-hidden">
                <div className="grid grid-cols-4 divide-x divide-slate-200">
                  <div className="px-3 py-2.5">
                    <p className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Customer</p>
                    <p className="text-xs font-semibold text-slate-900 mt-0.5 truncate">{selectedSubmission.customer_name || 'Unknown'}</p>
                    {selectedSubmission.customer_code && (
                      <p className="text-[10px] text-slate-400 font-mono">{selectedSubmission.customer_code}</p>
                    )}
                  </div>
                  <div className="px-3 py-2.5">
                    <p className="text-[10px] font-medium text-emerald-600 uppercase tracking-wider flex items-center gap-1">
                      <MapPin className="w-3 h-3" />Territory
                    </p>
                    <p className="text-xs font-semibold text-slate-900 mt-0.5">{selectedSubmission.territory_name || 'Unassigned'}</p>
                  </div>
                  <div className="px-3 py-2.5">
                    <p className="text-[10px] font-medium text-blue-600 uppercase tracking-wider flex items-center gap-1">
                      <MapPin className="w-3 h-3" />Sub-Territory
                    </p>
                    <p className="text-xs font-semibold text-slate-900 mt-0.5">{selectedSubmission.sub_territory_name || 'Unassigned'}</p>
                  </div>
                  <div className="px-3 py-2.5">
                    <p className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Status</p>
                    <div className="flex items-center gap-1 mt-0.5">
                      {getStatusConfig(selectedSubmission.status).icon}
                      <p className="text-xs font-semibold text-slate-900">{getStatusConfig(selectedSubmission.status).label}</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-4 divide-x divide-slate-200 border-t border-slate-200 bg-white">
                  <div className="px-3 py-2.5">
                    <p className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Cycle</p>
                    <p className="text-xs font-semibold text-slate-900 mt-0.5">{selectedSubmission.cycle_number}</p>
                  </div>
                  <div className="px-3 py-2.5">
                    <p className="text-[10px] font-medium text-slate-500 uppercase tracking-wider">Submitted</p>
                    <p className="text-xs font-semibold text-slate-900 mt-0.5">
                      {new Date(selectedSubmission.submitted_at).toLocaleDateString()}
                    </p>
                  </div>
                  {selectedSubmission.time_spent && (
                    <div className="px-3 py-2.5">
                      <p className="text-[10px] font-medium text-rose-500 uppercase tracking-wider flex items-center gap-1">
                        <Clock className="w-3 h-3" />Time Spent
                      </p>
                      <p className="text-xs font-semibold text-slate-900 mt-0.5">{selectedSubmission.time_spent}</p>
                    </div>
                  )}
                  {selectedSubmission.supervisor_name && (
                    <div className="px-3 py-2.5">
                      <p className="text-[10px] font-medium text-teal-600 uppercase tracking-wider flex items-center gap-1">
                        <User className="w-3 h-3" />Supervisor
                      </p>
                      <p className="text-xs font-semibold text-slate-900 mt-0.5">{selectedSubmission.supervisor_name}</p>
                    </div>
                  )}
                </div>

                {(selectedSubmission.form_started_at || selectedSubmission.form_end_time || (selectedSubmission.latitude && selectedSubmission.longitude)) && (
                  <div className="grid grid-cols-4 divide-x divide-slate-200 border-t border-slate-200">
                    {selectedSubmission.form_started_at && (
                      <div className="px-3 py-2.5">
                        <p className="text-[10px] font-medium text-green-600 uppercase tracking-wider flex items-center gap-1">
                          <Clock className="w-3 h-3" />Form Started
                        </p>
                        <p className="text-xs font-semibold text-slate-900 mt-0.5">{formatTimestamp(selectedSubmission.form_started_at)}</p>
                      </div>
                    )}
                    {selectedSubmission.form_end_time && (
                      <div className="px-3 py-2.5">
                        <p className="text-[10px] font-medium text-orange-600 uppercase tracking-wider flex items-center gap-1">
                          <Clock className="w-3 h-3" />Form Ended
                        </p>
                        <p className="text-xs font-semibold text-slate-900 mt-0.5">{formatTimestamp(selectedSubmission.form_end_time)}</p>
                      </div>
                    )}
                    {selectedSubmission.latitude && selectedSubmission.longitude && (
                      <div className="px-3 py-2.5">
                        <p className="text-[10px] font-medium text-cyan-600 uppercase tracking-wider flex items-center gap-1">
                          <MapPin className="w-3 h-3" />Location
                        </p>
                        <p className="text-xs font-semibold text-slate-900 mt-0.5">
                          {selectedSubmission.latitude.toFixed(4)}, {selectedSubmission.longitude.toFixed(4)}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#015324]" />
                  Form Responses
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  {selectedForm.form_schema.map((field) => {
                    const fieldValue = selectedSubmission.submission_data[field.id];
                    const isImageField = field.type === 'image';

                    // Check if field value contains image URL(s)
                    const hasImageUrls = isImageField && Array.isArray(fieldValue) &&
                      fieldValue.length > 0 &&
                      fieldValue[0]?.url;

                    // Also check for old format (single image with data property)
                    const hasLegacyImageData = isImageField && fieldValue &&
                      typeof fieldValue === 'object' &&
                      !Array.isArray(fieldValue) &&
                      fieldValue.data;

                    const hasImages = hasImageUrls || hasLegacyImageData;

                    return (
                      <div
                        key={field.id}
                        className={`bg-slate-50 rounded-lg p-3 border border-slate-200 ${hasImages ? 'col-span-2' : ''}`}
                      >
                        <p className="text-xs font-semibold text-slate-600 mb-1">
                          {field.label}{field.required && <span className="text-red-500 ml-0.5">*</span>}
                        </p>
                        {hasImageUrls ? (
                          <div className="mt-2 space-y-3">
                            {fieldValue.map((image: any, index: number) => (
                              <div key={image.id || index} className="border rounded-lg overflow-hidden bg-white group relative">
                                <div className="relative">
                                  <img
                                    src={image.url}
                                    alt={`Uploaded image ${index + 1}`}
                                    className="w-full h-auto max-h-96 object-contain cursor-pointer"
                                    onClick={() => setLightboxImage({ src: image.url, name: `image-${index + 1}.${image.type?.split('/')?.[1] || 'jpg'}` })}
                                    onError={(e) => {
                                      console.error('Failed to load image:', image.url);
                                      e.currentTarget.src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="%23f1f5f9"/><text x="50%" y="50%" font-family="Arial" font-size="14" fill="%2364748b" text-anchor="middle" dy=".3em">Failed to load image</text></svg>';
                                    }}
                                  />
                                  <div className="absolute top-2 right-2 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button
                                      onClick={(e) => { e.stopPropagation(); setLightboxImage({ src: image.url, name: `image-${index + 1}.${image.type?.split('/')?.[1] || 'jpg'}` }); }}
                                      className="p-1.5 bg-white/90 backdrop-blur-sm rounded-lg shadow-md hover:bg-white transition-colors"
                                      title="View full size"
                                    >
                                      <Maximize2 className="w-4 h-4 text-slate-700" />
                                    </button>
                                    <button
                                      onClick={(e) => { e.stopPropagation(); handleDownloadImage(image.url, `image-${index + 1}.${image.type?.split('/')?.[1] || 'jpg'}`); }}
                                      className="p-1.5 bg-white/90 backdrop-blur-sm rounded-lg shadow-md hover:bg-white transition-colors"
                                      title="Download image"
                                    >
                                      <Download className="w-4 h-4 text-slate-700" />
                                    </button>
                                  </div>
                                </div>
                                <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                                  <p className="text-xs text-slate-600">
                                    {image.type} {image.size ? `• ${(image.size / 1024).toFixed(2)} KB` : ''}
                                  </p>
                                  <button
                                    onClick={(e) => { e.stopPropagation(); handleDownloadImage(image.url, `image-${index + 1}.${image.type?.split('/')?.[1] || 'jpg'}`); }}
                                    className="flex items-center gap-1 text-xs text-[#015324] hover:text-[#013d1a] font-medium transition-colors"
                                  >
                                    <Download className="w-3 h-3" />
                                    Download
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : hasLegacyImageData ? (
                          <div className="mt-2 group relative border rounded-lg overflow-hidden bg-white">
                            <div className="relative">
                              <img
                                src={fieldValue.data}
                                alt={fieldValue.filename || 'Uploaded image'}
                                className="max-w-full h-auto max-h-96 object-contain cursor-pointer"
                                onClick={() => setLightboxImage({ src: fieldValue.data, name: fieldValue.filename })}
                              />
                              <div className="absolute top-2 right-2 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button
                                  onClick={(e) => { e.stopPropagation(); setLightboxImage({ src: fieldValue.data, name: fieldValue.filename }); }}
                                  className="p-1.5 bg-white/90 backdrop-blur-sm rounded-lg shadow-md hover:bg-white transition-colors"
                                  title="View full size"
                                >
                                  <Maximize2 className="w-4 h-4 text-slate-700" />
                                </button>
                                <button
                                  onClick={(e) => { e.stopPropagation(); handleDownloadImage(fieldValue.data, fieldValue.filename); }}
                                  className="p-1.5 bg-white/90 backdrop-blur-sm rounded-lg shadow-md hover:bg-white transition-colors"
                                  title="Download image"
                                >
                                  <Download className="w-4 h-4 text-slate-700" />
                                </button>
                              </div>
                            </div>
                            <div className="px-3 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
                              <p className="text-xs text-slate-600">
                                {fieldValue.filename} {fieldValue.size ? `(${(fieldValue.size / 1024).toFixed(2)} KB)` : ''}
                              </p>
                              <button
                                onClick={(e) => { e.stopPropagation(); handleDownloadImage(fieldValue.data, fieldValue.filename); }}
                                className="flex items-center gap-1 text-xs text-[#015324] hover:text-[#013d1a] font-medium transition-colors"
                              >
                                <Download className="w-3 h-3" />
                                Download
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-slate-900">
                            {fieldValue !== undefined
                              ? Array.isArray(fieldValue) ? fieldValue.join(', ') : String(fieldValue)
                              : 'N/A'}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {(selectedSubmission.status === 'pending' && userRole !== 'hq') && (
                <>
                  <div className="border-t border-slate-200 pt-4">
                    <p className="text-sm font-bold text-slate-700 mb-3">Review Action</p>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => setReviewAction('approved')}
                        disabled={submitting}
                        className={`flex items-center justify-center gap-2 px-4 py-3 rounded-lg transition-all font-semibold ${
                          reviewAction === 'approved'
                            ? 'bg-emerald-500 text-white shadow-md'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                        } disabled:opacity-50`}
                      >
                        <Check className="w-5 h-5" />
                        Approve
                      </button>
                      <button
                        onClick={() => setReviewAction('rejected')}
                        disabled={submitting}
                        className={`flex items-center justify-center gap-2 px-4 py-3 rounded-lg transition-all font-semibold ${
                          reviewAction === 'rejected'
                            ? 'bg-rose-500 text-white shadow-md'
                            : 'bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200'
                        } disabled:opacity-50`}
                      >
                        <X className="w-5 h-5" />
                        Reject
                      </button>
                    </div>
                  </div>

                  {reviewAction === 'rejected' && (
                    <div>
                      <label className="block text-sm font-bold text-rose-700 mb-2">
                        Rejection Reason <span className="text-rose-500">*</span>
                      </label>
                      <textarea
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="Provide a clear reason for rejection..."
                        rows={3}
                        disabled={submitting}
                        className="w-full px-4 py-3 border border-rose-300 rounded-lg focus:ring-2 focus:ring-rose-500 focus:border-rose-500 resize-none text-sm disabled:opacity-50"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-bold text-slate-700 mb-2">
                      Review Notes {reviewAction === 'approved' && '(Optional)'}
                    </label>
                    <textarea
                      value={reviewNotes}
                      onChange={(e) => setReviewNotes(e.target.value)}
                      placeholder="Add additional notes or comments..."
                      rows={3}
                      disabled={submitting}
                      className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#015324] focus:border-[#015324] resize-none text-sm disabled:opacity-50"
                    />
                  </div>
                </>
              )}

              {(selectedSubmission.status === 'pending' && userRole === 'hq') && (
                <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 flex items-start gap-3">
                  <Eye className="w-5 h-5 text-slate-500 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-slate-700">
                      View-Only Mode
                    </p>
                    <p className="text-xs text-slate-600 mt-1">
                      As an HQ user, you can view submissions but cannot approve or reject them. Review actions are performed by Level 3+ users.
                    </p>
                  </div>
                </div>
              )}

              {(selectedSubmission.status === 'approved' || selectedSubmission.status === 'rejected') && (
                <div className={`p-4 rounded-lg border flex items-start gap-3 ${selectedSubmission.status === 'approved' ? 'bg-emerald-50 border-emerald-200' : 'bg-rose-50 border-rose-200'}`}>
                  {selectedSubmission.status === 'approved'
                    ? <Check className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                    : <X className="w-5 h-5 text-rose-600 mt-0.5 shrink-0" />
                  }
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-semibold ${selectedSubmission.status === 'approved' ? 'text-emerald-800' : 'text-rose-800'}`}>
                      This submission has been {selectedSubmission.status}
                    </p>
                    {isClientAdmin ? (
                      <p className="text-xs text-slate-600 mt-1">
                        As a client admin, you can reverse this decision to reset the submission back to pending.
                      </p>
                    ) : (
                      <p className="text-xs text-slate-600 mt-1">
                        Four-eye review policy: Submissions cannot be modified after review.
                      </p>
                    )}
                  </div>
                  {isClientAdmin && (
                    <button
                      onClick={handleReverse}
                      disabled={reversing}
                      className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 hover:border-slate-400 transition-all disabled:opacity-50"
                    >
                      {reversing ? (
                        <div className="w-3.5 h-3.5 border-2 border-slate-500 border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <RotateCcw className="w-3.5 h-3.5" />
                      )}
                      Reverse Decision
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="border-t border-slate-200 bg-slate-50 px-6 py-4 flex items-center justify-end gap-3">
              <button
                onClick={() => setShowReviewModal(false)}
                disabled={submitting}
                className="px-5 py-2 text-slate-700 hover:bg-slate-200 rounded-lg transition-all font-semibold disabled:opacity-50"
              >
                {(selectedSubmission.status === 'pending' && userRole !== 'hq') ? 'Cancel' : 'Close'}
              </button>
              {(selectedSubmission.status === 'pending' && userRole !== 'hq') && (
                <button
                  onClick={handleReview}
                  disabled={submitting}
                  className="px-6 py-2 bg-gradient-to-r from-[#015324] to-[#014a20] text-white rounded-lg hover:shadow-md transition-all font-semibold disabled:opacity-50 flex items-center gap-2"
                >
                  {submitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      Submitting...
                    </>
                  ) : (
                    <>
                      {reviewAction === 'approved' ? <Check className="w-4 h-4" /> : <X className="w-4 h-4" />}
                      {reviewAction === 'approved' ? 'Approve' : 'Reject'} Submission
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                <Trash2 className="w-5 h-5 text-red-600" />
              </div>
              <h3 className="text-lg font-semibold text-slate-800">Delete Submission</h3>
            </div>
            <p className="text-sm text-slate-600 mb-2">
              Are you sure you want to delete this form submission?
            </p>
            <div className="bg-slate-50 rounded-lg p-3 mb-5 text-sm space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Form</span>
                <span className="font-medium text-slate-800 text-right max-w-[60%] truncate">
                  {forms.find(f => f.id === deleteTarget.form_id)?.title || '-'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Customer</span>
                <span className="font-medium text-slate-800">{deleteTarget.customer_name || 'Unknown'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Customer Code</span>
                <span className="font-medium text-slate-800">{deleteTarget.customer_code || '-'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Cycle</span>
                <span className="font-medium text-slate-800">{deleteTarget.cycle_number || '-'}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Status</span>
                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                  deleteTarget.status === 'approved' ? 'bg-green-100 text-green-700' :
                  deleteTarget.status === 'rejected' ? 'bg-red-100 text-red-700' :
                  'bg-amber-100 text-amber-700'
                }`}>
                  {deleteTarget.status.charAt(0).toUpperCase() + deleteTarget.status.slice(1)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Submitted</span>
                <span className="font-medium text-slate-800">{formatTimestamp(deleteTarget.submitted_at)}</span>
              </div>
              {deleteTarget.submitter_name && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Submitted By</span>
                  <span className="font-medium text-slate-800">{deleteTarget.submitter_name}</span>
                </div>
              )}
              {deleteTarget.territory_name && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Territory</span>
                  <span className="font-medium text-slate-800">{deleteTarget.territory_name}</span>
                </div>
              )}
            </div>
            <p className="text-xs text-red-600 mb-5">
              This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-4 py-2 text-slate-700 hover:bg-slate-100 rounded-lg transition-colors font-medium text-sm disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteSubmission}
                disabled={deleting}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium text-sm disabled:opacity-50 flex items-center gap-2"
              >
                {deleting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Deleting...
                  </>
                ) : (
                  'Delete'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {lightboxImage && (
        <div
          className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[60] p-4"
          onClick={() => setLightboxImage(null)}
        >
          <div className="relative max-w-[90vw] max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="absolute -top-12 right-0 flex items-center gap-2">
              <button
                onClick={() => handleDownloadImage(lightboxImage.src, lightboxImage.name)}
                className="flex items-center gap-2 px-3 py-2 bg-white/15 hover:bg-white/25 text-white rounded-lg transition-colors text-sm font-medium backdrop-blur-sm"
              >
                <Download className="w-4 h-4" />
                Download
              </button>
              <button
                onClick={() => setLightboxImage(null)}
                className="p-2 bg-white/15 hover:bg-white/25 text-white rounded-lg transition-colors backdrop-blur-sm"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={lightboxImage.src}
              alt={lightboxImage.name || 'Full size image'}
              className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl"
            />
            {lightboxImage.name && (
              <p className="text-center text-white/70 text-sm mt-3">{lightboxImage.name}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
