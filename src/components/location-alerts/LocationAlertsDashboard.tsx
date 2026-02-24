import { useState, useEffect, useCallback } from 'react';
import {
  MapPin,
  Search,
  Filter,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
  Download,
  Navigation,
  Clock,
  User,
  X,
} from 'lucide-react';
import { supabase } from '../../lib/supabase/client';
import { DateRangeSelector, getInitialDateRange } from '../common/DateRangeSelector';
import type { DateRangeValue } from '../common/DateRangeSelector';

interface LocationAlert {
  id: string;
  org_id: string;
  customer_id: string;
  agent_id: string;
  visit_session_id: string | null;
  previous_latitude: number | null;
  previous_longitude: number | null;
  new_latitude: number;
  new_longitude: number;
  distance_meters: number;
  reason: string;
  created_at: string;
  customer_name?: string;
  customer_code?: string;
  agent_name?: string;
}

interface AlertStats {
  total: number;
  location_change: number;
  range_miscalculation: number;
  avg_distance: number;
}

const PAGE_SIZE = 25;

const REASON_CONFIG: Record<string, { label: string; color: string; bg: string; border: string }> = {
  location_change: {
    label: 'Location Change',
    color: 'text-amber-700',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
  },
  range_miscalculation: {
    label: 'Range Miscalculation',
    color: 'text-sky-700',
    bg: 'bg-sky-50',
    border: 'border-sky-200',
  },
};

function formatDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km`;
  }
  return `${Math.round(meters)} m`;
}

function formatDateTime(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function LocationAlertsDashboard() {
  const [alerts, setAlerts] = useState<LocationAlert[]>([]);
  const [stats, setStats] = useState<AlertStats>({ total: 0, location_change: 0, range_miscalculation: 0, avg_distance: 0 });
  const [loading, setLoading] = useState(true);
  const [orgId, setOrgId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [reasonFilter, setReasonFilter] = useState<string>('');
  const [dateRange, setDateRange] = useState<DateRangeValue>(getInitialDateRange('last7days'));
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedAlert, setSelectedAlert] = useState<LocationAlert | null>(null);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase
          .from('users')
          .select('org_id, role:roles(name)')
          .eq('id', user.id)
          .maybeSingle();
        if (data) {
          setOrgId(data.org_id);
          const roleName = (data.role as any)?.name || '';
          setUserRole(roleName);
          if (roleName !== 'client_admin') {
            setReasonFilter('location_change');
          }
        }
      }
    })();
  }, []);

  const loadAlerts = useCallback(async () => {
    if (!orgId) return;
    setLoading(true);

    const startTs = `${dateRange.startDate}T00:00:00`;
    const endTs = `${dateRange.endDate}T23:59:59`;

    let query = supabase
      .from('customer_location_change_alerts')
      .select('*', { count: 'exact' })
      .eq('org_id', orgId)
      .gte('created_at', startTs)
      .lte('created_at', endTs)
      .order('created_at', { ascending: false })
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);

    if (reasonFilter) {
      query = query.eq('reason', reasonFilter);
    }

    const { data, count, error } = await query;

    if (error) {
      console.error('Failed to load alerts:', error);
      setLoading(false);
      return;
    }

    const alertRows = data || [];
    setTotalCount(count || 0);

    if (alertRows.length === 0) {
      setAlerts([]);
      setLoading(false);
      return;
    }

    const customerIds = [...new Set(alertRows.map(a => a.customer_id))];
    const agentIds = [...new Set(alertRows.map(a => a.agent_id))];

    const [custResult, agentResult] = await Promise.all([
      supabase.from('customers').select('id, customer_name, customer_code').in('id', customerIds),
      supabase.from('users').select('id, full_name').in('id', agentIds),
    ]);

    const custMap = new Map((custResult.data || []).map(c => [c.id, c]));
    const agentMap = new Map((agentResult.data || []).map(a => [a.id, a]));

    const enriched: LocationAlert[] = alertRows.map(a => ({
      ...a,
      customer_name: custMap.get(a.customer_id)?.customer_name || 'Unknown Customer',
      customer_code: custMap.get(a.customer_id)?.customer_code || '',
      agent_name: agentMap.get(a.agent_id)?.full_name || 'Unknown Agent',
    }));

    const filtered = searchTerm
      ? enriched.filter(a =>
          a.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          a.customer_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
          a.agent_name?.toLowerCase().includes(searchTerm.toLowerCase())
        )
      : enriched;

    setAlerts(filtered);
    setLoading(false);
  }, [orgId, dateRange, page, reasonFilter, searchTerm]);

  const loadStats = useCallback(async () => {
    if (!orgId) return;
    const startTs = `${dateRange.startDate}T00:00:00`;
    const endTs = `${dateRange.endDate}T23:59:59`;

    let query = supabase
      .from('customer_location_change_alerts')
      .select('reason, distance_meters')
      .eq('org_id', orgId)
      .gte('created_at', startTs)
      .lte('created_at', endTs);

    if (userRole && userRole !== 'client_admin') {
      query = query.eq('reason', 'location_change');
    }

    const { data } = await query;

    if (data) {
      const total = data.length;
      const location_change = data.filter(d => d.reason === 'location_change').length;
      const range_miscalculation = data.filter(d => d.reason === 'range_miscalculation').length;
      const avg_distance = total > 0 ? data.reduce((sum, d) => sum + d.distance_meters, 0) / total : 0;
      setStats({ total, location_change, range_miscalculation, avg_distance });
    }
  }, [orgId, dateRange, userRole]);

  useEffect(() => {
    loadAlerts();
    loadStats();
  }, [loadAlerts, loadStats]);

  useEffect(() => {
    setPage(0);
  }, [searchTerm, reasonFilter, dateRange]);

  const isClientAdmin = userRole === 'client_admin';
  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  const handleExportCSV = () => {
    if (alerts.length === 0) return;
    const headers = ['Date', 'Customer', 'Code', 'Agent', 'Reason', 'Distance (m)', 'Prev Lat', 'Prev Lng', 'New Lat', 'New Lng'];
    const rows = alerts.map(a => [
      new Date(a.created_at).toISOString(),
      a.customer_name || '',
      a.customer_code || '',
      a.agent_name || '',
      a.reason,
      a.distance_meters.toFixed(2),
      a.previous_latitude?.toString() || '',
      a.previous_longitude?.toString() || '',
      a.new_latitude.toString(),
      a.new_longitude.toString(),
    ]);
    const csv = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `location-alerts-${dateRange.startDate}-to-${dateRange.endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Location Change Alerts</h1>
          <p className="text-sm text-slate-500 mt-1">
            Monitor customer location changes triggered by field agents
          </p>
        </div>
        <div className="flex items-center gap-3">
          <DateRangeSelector value={dateRange} onChange={setDateRange} />
          <button
            onClick={() => { loadAlerts(); loadStats(); }}
            className="p-2.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className={`grid grid-cols-1 sm:grid-cols-2 ${isClientAdmin ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-4`}>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2.5 bg-slate-100 rounded-lg">
              <AlertTriangle className="w-5 h-5 text-slate-600" />
            </div>
            <span className="text-sm font-medium text-slate-500">Total Alerts</span>
          </div>
          <p className="text-3xl font-bold text-slate-900">{stats.total.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2.5 bg-amber-50 rounded-lg">
              <MapPin className="w-5 h-5 text-amber-600" />
            </div>
            <span className="text-sm font-medium text-slate-500">Location Changes</span>
          </div>
          <p className="text-3xl font-bold text-amber-700">{stats.location_change.toLocaleString()}</p>
        </div>
        {isClientAdmin && (
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2.5 bg-sky-50 rounded-lg">
                <Navigation className="w-5 h-5 text-sky-600" />
              </div>
              <span className="text-sm font-medium text-slate-500">Range Miscalculations</span>
            </div>
            <p className="text-3xl font-bold text-sky-700">{stats.range_miscalculation.toLocaleString()}</p>
          </div>
        )}
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2.5 bg-teal-50 rounded-lg">
              <ArrowRight className="w-5 h-5 text-teal-600" />
            </div>
            <span className="text-sm font-medium text-slate-500">Avg Distance</span>
          </div>
          <p className="text-3xl font-bold text-teal-700">{formatDistance(stats.avg_distance)}</p>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200">
        <div className="p-4 border-b border-slate-200">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Search by customer, code, or agent..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition-colors"
              />
            </div>
            <div className="flex items-center gap-2">
              {isClientAdmin && (
                <button
                  onClick={() => setShowFilters(!showFilters)}
                  className={`flex items-center gap-2 px-3 py-2.5 border rounded-lg text-sm transition-colors ${
                    showFilters || reasonFilter
                      ? 'border-teal-300 bg-teal-50 text-teal-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Filter className="w-4 h-4" />
                  Filters
                  {reasonFilter && (
                    <span className="w-2 h-2 bg-teal-500 rounded-full" />
                  )}
                </button>
              )}
              <button
                onClick={handleExportCSV}
                disabled={alerts.length === 0}
                className="flex items-center gap-2 px-3 py-2.5 border border-slate-200 rounded-lg text-sm text-slate-600 hover:bg-slate-50 transition-colors disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                Export
              </button>
            </div>
          </div>

          {showFilters && isClientAdmin && (
            <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-3">
              <label className="text-sm text-slate-500">Reason:</label>
              <select
                value={reasonFilter}
                onChange={(e) => setReasonFilter(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500"
              >
                <option value="">All Reasons</option>
                <option value="location_change">Location Change</option>
                <option value="range_miscalculation">Range Miscalculation</option>
              </select>
              {reasonFilter && (
                <button
                  onClick={() => setReasonFilter('')}
                  className="text-xs text-slate-500 hover:text-slate-700 flex items-center gap-1"
                >
                  <X className="w-3 h-3" />
                  Clear
                </button>
              )}
            </div>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <RefreshCw className="w-6 h-6 text-slate-400 animate-spin" />
          </div>
        ) : alerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-slate-400">
            <MapPin className="w-12 h-12 mb-3" />
            <p className="text-lg font-medium">No location alerts found</p>
            <p className="text-sm mt-1">Try adjusting your date range or filters</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Date & Time</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Customer</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Agent</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Reason</th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Distance</th>
                    <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Coordinates</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {alerts.map((alert) => {
                    const rc = REASON_CONFIG[alert.reason] || { label: alert.reason, color: 'text-slate-700', bg: 'bg-slate-50', border: 'border-slate-200' };
                    return (
                      <tr
                        key={alert.id}
                        className="hover:bg-slate-50/50 transition-colors cursor-pointer"
                        onClick={() => setSelectedAlert(alert)}
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <Clock className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                            <span className="text-sm text-slate-700 whitespace-nowrap">
                              {formatDateTime(alert.created_at)}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div>
                            <p className="text-sm font-medium text-slate-900 truncate max-w-[200px]">
                              {alert.customer_name}
                            </p>
                            <p className="text-xs text-slate-500">{alert.customer_code}</p>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-teal-100 flex items-center justify-center flex-shrink-0">
                              <User className="w-3 h-3 text-teal-700" />
                            </div>
                            <span className="text-sm text-slate-700 truncate max-w-[150px]">
                              {alert.agent_name}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${rc.bg} ${rc.color} border ${rc.border}`}>
                            {rc.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <span className={`text-sm font-semibold ${
                            alert.distance_meters > 1000 ? 'text-red-600' : alert.distance_meters > 200 ? 'text-amber-600' : 'text-slate-700'
                          }`}>
                            {formatDistance(alert.distance_meters)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              window.open(`https://www.google.com/maps?q=${alert.new_latitude},${alert.new_longitude}`, '_blank');
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors"
                          >
                            <MapPin className="w-3 h-3" />
                            View
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50/50">
              <p className="text-sm text-slate-500">
                Showing {page * PAGE_SIZE + 1}-{Math.min((page + 1) * PAGE_SIZE, totalCount)} of {totalCount.toLocaleString()}
              </p>
              <div className="flex items-center gap-1">
                <button onClick={() => setPage(0)} disabled={page === 0} className="p-1.5 rounded hover:bg-slate-200 disabled:opacity-30 transition-colors">
                  <ChevronsLeft className="w-4 h-4" />
                </button>
                <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0} className="p-1.5 rounded hover:bg-slate-200 disabled:opacity-30 transition-colors">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-3 text-sm text-slate-600">
                  Page {page + 1} of {totalPages}
                </span>
                <button onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1} className="p-1.5 rounded hover:bg-slate-200 disabled:opacity-30 transition-colors">
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button onClick={() => setPage(totalPages - 1)} disabled={page >= totalPages - 1} className="p-1.5 rounded hover:bg-slate-200 disabled:opacity-30 transition-colors">
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {selectedAlert && (
        <AlertDetailModal alert={selectedAlert} onClose={() => setSelectedAlert(null)} />
      )}
    </div>
  );
}

function AlertDetailModal({ alert, onClose }: { alert: LocationAlert; onClose: () => void }) {
  const rc = REASON_CONFIG[alert.reason] || { label: alert.reason, color: 'text-slate-700', bg: 'bg-slate-50', border: 'border-slate-200' };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 border-b border-slate-200">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Location Alert Detail</h3>
              <p className="text-sm text-slate-500 mt-0.5">{formatDateTime(alert.created_at)}</p>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
              <X className="w-5 h-5 text-slate-400" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">Customer</p>
              <p className="text-sm font-semibold text-slate-900">{alert.customer_name}</p>
              <p className="text-xs text-slate-500">{alert.customer_code}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">Agent</p>
              <p className="text-sm font-semibold text-slate-900">{alert.agent_name}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">Reason</p>
              <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${rc.bg} ${rc.color} border ${rc.border}`}>
                {rc.label}
              </span>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">Distance</p>
              <p className={`text-lg font-bold ${
                alert.distance_meters > 1000 ? 'text-red-600' : alert.distance_meters > 200 ? 'text-amber-600' : 'text-teal-700'
              }`}>
                {formatDistance(alert.distance_meters)}
              </p>
            </div>
          </div>

          <div className="bg-slate-50 rounded-xl p-4 space-y-3">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">Coordinates</p>
            {alert.previous_latitude != null && alert.previous_longitude != null && (
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center flex-shrink-0">
                  <MapPin className="w-4 h-4 text-slate-500" />
                </div>
                <div className="flex-1">
                  <p className="text-xs text-slate-500">Previous Location</p>
                  <p className="text-sm font-mono text-slate-700">
                    {alert.previous_latitude.toFixed(6)}, {alert.previous_longitude.toFixed(6)}
                  </p>
                </div>
                <button
                  onClick={() => window.open(`https://www.google.com/maps?q=${alert.previous_latitude},${alert.previous_longitude}`, '_blank')}
                  className="text-xs text-teal-600 hover:text-teal-800"
                >
                  Map
                </button>
              </div>
            )}
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-teal-100 flex items-center justify-center flex-shrink-0">
                <MapPin className="w-4 h-4 text-teal-600" />
              </div>
              <div className="flex-1">
                <p className="text-xs text-slate-500">New Location</p>
                <p className="text-sm font-mono text-slate-700">
                  {alert.new_latitude.toFixed(6)}, {alert.new_longitude.toFixed(6)}
                </p>
              </div>
              <button
                onClick={() => window.open(`https://www.google.com/maps?q=${alert.new_latitude},${alert.new_longitude}`, '_blank')}
                className="text-xs text-teal-600 hover:text-teal-800"
              >
                Map
              </button>
            </div>
            {alert.previous_latitude != null && (
              <div className="flex items-center justify-center pt-1">
                <ArrowRight className="w-4 h-4 text-slate-400 mr-2" />
                <span className="text-sm font-medium text-slate-600">
                  Moved {formatDistance(alert.distance_meters)}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
