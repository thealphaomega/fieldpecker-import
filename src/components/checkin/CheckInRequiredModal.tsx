import { useState, useEffect } from 'react';
import { LogIn, MapPin, Clock, RefreshCw, AlertCircle, CheckCircle } from 'lucide-react';
import { CheckinService } from '../../lib/checkin/checkin-service';
import { useToast } from '../../contexts/ToastContext';

interface CheckInRequiredModalProps {
  userId: string;
  orgId: string;
  userName: string;
  onCheckInComplete: () => void;
}

export function CheckInRequiredModal({ userId, orgId, userName, onCheckInComplete }: CheckInRequiredModalProps) {
  const { showSuccess, showError } = useToast();
  const [processing, setProcessing] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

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
      showSuccess('Successfully checked in! Welcome to your workday.');

      setTimeout(() => {
        onCheckInComplete();
      }, 1000);
    } catch (error: any) {
      showError('Failed to check in: ' + error.message);
      setProcessing(false);
    }
  };

  const formatTime = () => {
    return currentTime.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const formatDate = () => {
    return currentTime.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center z-[9999] p-4">
      {/* Animated background pattern */}
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-0 left-0 w-96 h-96 bg-teal-500 rounded-full filter blur-3xl animate-pulse"></div>
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-emerald-500 rounded-full filter blur-3xl animate-pulse" style={{ animationDelay: '1s' }}></div>
      </div>

      <div className="relative bg-white rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden">
        {/* Header with gradient */}
        <div className="bg-gradient-to-r from-teal-500 to-emerald-600 px-8 py-10 text-center relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -translate-y-32 translate-x-32"></div>
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-white/10 rounded-full translate-y-24 -translate-x-24"></div>

          <div className="relative z-10">
            <div className="w-20 h-20 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-2xl">
              <LogIn className="w-10 h-10 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-white mb-2">Welcome Back!</h1>
            <p className="text-lg text-white/90 font-medium">{userName}</p>
            <div className="mt-4 space-y-1">
              <div className="text-sm text-white/80">{formatDate()}</div>
              <div className="text-2xl font-bold text-white tabular-nums">{formatTime()}</div>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="px-8 py-8 space-y-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Check-In Required</h2>
            <p className="text-slate-600">
              Please check in to start your workday and access the dashboard.
            </p>
          </div>

          {/* Info cards */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-gradient-to-br from-teal-50 to-emerald-50 rounded-xl p-4 border border-teal-100">
              <div className="flex items-center gap-2 text-xs text-teal-600 mb-1">
                <Clock className="w-4 h-4" />
                <span className="font-semibold">Start Time</span>
              </div>
              <div className="text-lg font-bold text-teal-900">
                {currentTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>

            <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl p-4 border border-blue-100">
              <div className="flex items-center gap-2 text-xs text-blue-600 mb-1">
                <MapPin className="w-4 h-4" />
                <span className="font-semibold">Location</span>
              </div>
              <div className="text-sm font-bold text-blue-900">GPS Tracking</div>
            </div>
          </div>

          {/* Location permission notice */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3">
            <MapPin className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="text-sm font-semibold text-blue-900 mb-1">Location Permission</div>
              <p className="text-xs text-blue-700">
                We'll request your location to track your check-in point. This helps verify your work location and ensures accurate attendance records.
              </p>
            </div>
          </div>

          {locationError && (
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
              <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <div className="text-sm font-semibold text-amber-900 mb-1">Location Warning</div>
                <p className="text-xs text-amber-700">{locationError}</p>
              </div>
            </div>
          )}

          {/* Check-in button */}
          <button
            onClick={handleCheckIn}
            disabled={processing}
            className="w-full flex items-center justify-center gap-3 px-6 py-4 bg-gradient-to-r from-teal-500 to-emerald-600 text-white rounded-xl hover:from-teal-600 hover:to-emerald-700 transition-all disabled:opacity-50 font-semibold text-lg shadow-xl shadow-teal-500/30 disabled:cursor-not-allowed"
          >
            {processing ? (
              <>
                <RefreshCw className="w-6 h-6 animate-spin" />
                <span>Checking In...</span>
              </>
            ) : (
              <>
                <LogIn className="w-6 h-6" />
                <span>Check In Now</span>
              </>
            )}
          </button>

          {/* Note */}
          <div className="text-center">
            <p className="text-xs text-slate-500">
              You must check in to access your dashboard and begin work activities.
            </p>
          </div>
        </div>

        {/* Footer accent */}
        <div className="h-2 bg-gradient-to-r from-teal-500 to-emerald-600"></div>
      </div>
    </div>
  );
}
