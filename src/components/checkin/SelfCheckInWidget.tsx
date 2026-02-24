import { useState, useEffect } from 'react';
import { LogIn, LogOut, MapPin, Clock, RefreshCw, AlertCircle } from 'lucide-react';
import { CheckinService } from '../../lib/checkin/checkin-service';
import { useToast } from '../../contexts/ToastContext';
import type { Checkin } from '../../lib/checkin/types';

interface SelfCheckInWidgetProps {
  userId: string;
  orgId: string;
  userRole?: string;
}

export function SelfCheckInWidget({ userId, orgId, userRole = '' }: SelfCheckInWidgetProps) {
  const { showSuccess, showError } = useToast();
  const [activeCheckin, setActiveCheckin] = useState<Checkin | null>(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [locationError, setLocationError] = useState<string | null>(null);


  useEffect(() => {
    loadActiveCheckin();
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, [userId, orgId]);

  const loadActiveCheckin = async () => {
    try {
      setLoading(true);

      // First try to get today's check-in (whether active or completed)
      let checkin = await CheckinService.getTodayCheckin(userId, orgId);

      // If no check-in found for today, check if there's an active check-in
      // (handles edge cases like timezone issues or check-ins from previous day)
      if (!checkin) {
        const activeCheckin = await CheckinService.getActiveCheckin(userId);
        if (activeCheckin && activeCheckin.org_id === orgId) {
          checkin = activeCheckin;
        }
      }

      setActiveCheckin(checkin);
    } catch (error: any) {
      console.error('Error loading check-in:', error);
    } finally {
      setLoading(false);
    }
  };

  const getLocation = (): Promise<{ latitude: number; longitude: number }> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation is not supported by your browser'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        },
        (error) => {
          reject(error);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        }
      );
    });
  };

  const handleCheckIn = async () => {
    try {
      setProcessing(true);
      setLocationError(null);

      let latitude: number | undefined;
      let longitude: number | undefined;

      try {
        const location = await getLocation();
        latitude = location.latitude;
        longitude = location.longitude;
      } catch (error: any) {
        setLocationError('Location access denied. Check-in will proceed without location.');
        console.warn('Location error:', error);
      }

      await CheckinService.checkIn(userId, orgId, latitude, longitude);
      showSuccess('Successfully checked in!');
      await loadActiveCheckin();
    } catch (error: any) {
      showError('Failed to check in: ' + error.message);
    } finally {
      setProcessing(false);
    }
  };

  const handleCheckOut = async () => {
    if (!activeCheckin) return;

    try {
      setProcessing(true);
      setLocationError(null);

      let latitude: number | undefined;
      let longitude: number | undefined;

      try {
        const location = await getLocation();
        latitude = location.latitude;
        longitude = location.longitude;
      } catch (error: any) {
        setLocationError('Location access denied. Check-out will proceed without location.');
        console.warn('Location error:', error);
      }

      await CheckinService.checkOut(activeCheckin.id, latitude, longitude);
      showSuccess('Successfully checked out!');
      await loadActiveCheckin();
    } catch (error: any) {
      showError('Failed to check out: ' + error.message);
    } finally {
      setProcessing(false);
    }
  };

  const formatDuration = () => {
    if (!activeCheckin) return '0h 0m';
    const start = new Date(activeCheckin.check_in_at).getTime();
    const end = activeCheckin.check_out_at ? new Date(activeCheckin.check_out_at).getTime() : currentTime.getTime();
    const diff = end - start;
    const hours = Math.floor(diff / 3600000);
    const minutes = Math.floor((diff % 3600000) / 60000);
    const seconds = Math.floor((diff % 60000) / 1000);

    if (activeCheckin.check_out_at) {
      return `${hours}h ${minutes}m`;
    }
    return `${hours}h ${minutes}m ${seconds}s`;
  };

  const isCheckedOut = activeCheckin?.check_out_at != null;

  const formatTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex items-center justify-center py-8">
          <RefreshCw className="w-6 h-6 text-teal-500 animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
      <div className={`p-6 ${isCheckedOut ? 'bg-gradient-to-r from-slate-500 to-slate-600' : 'bg-gradient-to-r from-teal-500 to-emerald-600'}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
              {activeCheckin ? (
                isCheckedOut ? <LogOut className="w-6 h-6 text-white" /> : <LogIn className="w-6 h-6 text-white" />
              ) : (
                <LogIn className="w-6 h-6 text-white" />
              )}
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">
                {activeCheckin ? (isCheckedOut ? 'Checked Out' : 'Checked In') : 'Check In'}
              </h3>
              <p className="text-xs text-white/80">
                {activeCheckin ? (isCheckedOut ? 'Workday completed' : 'You are currently on duty') : 'Start your workday'}
              </p>
            </div>
          </div>
          {activeCheckin && !isCheckedOut && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-white/20 backdrop-blur-sm rounded-full">
              <div className="w-2 h-2 rounded-full bg-white animate-pulse"></div>
              <span className="text-xs font-semibold text-white">Active</span>
            </div>
          )}
          {activeCheckin && isCheckedOut && (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-white/20 backdrop-blur-sm rounded-full">
              <span className="text-xs font-semibold text-white">Completed</span>
            </div>
          )}
        </div>
      </div>

      <div className="p-6 space-y-4">
        {activeCheckin ? (
          <>
            <div className={`grid ${isCheckedOut ? 'grid-cols-3' : 'grid-cols-2'} gap-4`}>
              <div className="bg-slate-50 rounded-xl p-4">
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Check-in Time</span>
                </div>
                <div className="text-lg font-bold text-slate-900">
                  {formatTime(activeCheckin.check_in_at)}
                </div>
              </div>

              {isCheckedOut && (
                <div className="bg-slate-50 rounded-xl p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Check-out Time</span>
                  </div>
                  <div className="text-lg font-bold text-slate-900">
                    {formatTime(activeCheckin.check_out_at!)}
                  </div>
                </div>
              )}

              <div className={`rounded-xl p-4 border ${isCheckedOut ? 'bg-gradient-to-br from-slate-50 to-slate-100 border-slate-200' : 'bg-gradient-to-br from-teal-50 to-emerald-50 border-teal-100'}`}>
                <div className={`flex items-center gap-2 text-xs mb-1 ${isCheckedOut ? 'text-slate-600' : 'text-teal-600'}`}>
                  <Clock className="w-3.5 h-3.5" />
                  <span>Duration</span>
                </div>
                <div className={`text-lg font-bold ${isCheckedOut ? 'text-slate-800' : 'text-teal-800'}`}>
                  {formatDuration()}
                </div>
              </div>
            </div>

            {activeCheckin.check_in_latitude && activeCheckin.check_in_longitude && (
              <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2">
                <MapPin className="w-4 h-4 text-teal-500" />
                <span>
                  Location: {activeCheckin.check_in_latitude.toFixed(4)}, {activeCheckin.check_in_longitude.toFixed(4)}
                </span>
              </div>
            )}

            {!isCheckedOut && (
              <button
                onClick={handleCheckOut}
                disabled={processing}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-xl hover:from-red-600 hover:to-red-700 transition-all disabled:opacity-50 font-medium shadow-lg shadow-red-500/25"
              >
                {processing ? (
                  <RefreshCw className="w-5 h-5 animate-spin" />
                ) : (
                  <LogOut className="w-5 h-5" />
                )}
                {processing ? 'Checking Out...' : 'Check Out'}
              </button>
            )}

            {isCheckedOut && (
              <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
                <p className="text-sm text-green-700 font-medium">
                  Workday completed! See you tomorrow.
                </p>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="bg-slate-50 rounded-xl p-4 text-center">
              <p className="text-sm text-slate-600">
                You are not currently checked in. Start your workday by checking in now.
              </p>
            </div>

            {locationError && (
              <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-amber-700">{locationError}</p>
              </div>
            )}

            <button
              onClick={handleCheckIn}
              disabled={processing}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-teal-500 to-emerald-600 text-white rounded-xl hover:from-teal-600 hover:to-emerald-700 transition-all disabled:opacity-50 font-medium shadow-lg shadow-teal-500/25"
            >
              {processing ? (
                <RefreshCw className="w-5 h-5 animate-spin" />
              ) : (
                <LogIn className="w-5 h-5" />
              )}
              {processing ? 'Checking In...' : 'Check In Now'}
            </button>

            <p className="text-xs text-slate-500 text-center">
              Location access may be requested for check-in tracking
            </p>
          </>
        )}
      </div>
    </div>
  );
}
