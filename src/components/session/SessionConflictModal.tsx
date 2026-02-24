import { AlertTriangle, LogOut, Shield, Clock, User } from 'lucide-react';

interface SessionConflictModalProps {
  isExistingSession: boolean;
  onStayLoggedIn: () => void;
  onLogout: () => void;
  deviceInfo?: {
    browser?: string;
    os?: string;
    device?: string;
  };
}

export function SessionConflictModal({
  isExistingSession,
  onStayLoggedIn,
  onLogout,
  deviceInfo
}: SessionConflictModalProps) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      <div
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-md"
        style={{ backdropFilter: 'blur(8px)' }}
      />

      <div className="relative bg-white rounded-3xl shadow-2xl max-w-md w-full mx-4 overflow-hidden animate-in fade-in zoom-in duration-300">
        <div className="bg-gradient-to-br from-amber-500 to-orange-500 p-6 text-white">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-sm">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-bold">Session Conflict Detected</h3>
              <p className="text-sm text-white/80">Multiple login attempt</p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {isExistingSession ? (
            <>
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-amber-500 rounded-xl flex items-center justify-center flex-shrink-0">
                    <User className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-slate-900 mb-1">
                      Someone is trying to log in with your account
                    </h4>
                    <p className="text-sm text-slate-600">
                      Another login attempt has been detected. This could be you logging in from
                      a different device, or someone else trying to access your account.
                    </p>
                  </div>
                </div>
              </div>

              {deviceInfo && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
                  <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                    New Login Details
                  </p>
                  {deviceInfo.device && (
                    <div className="flex items-center gap-2 text-sm text-slate-700">
                      <Shield className="w-4 h-4 text-slate-400" />
                      <span>Device: {deviceInfo.device}</span>
                    </div>
                  )}
                  {deviceInfo.browser && (
                    <div className="flex items-center gap-2 text-sm text-slate-700">
                      <Shield className="w-4 h-4 text-slate-400" />
                      <span>Browser: {deviceInfo.browser}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-sm text-slate-700">
                    <Clock className="w-4 h-4 text-slate-400" />
                    <span>Time: {new Date().toLocaleTimeString()}</span>
                  </div>
                </div>
              )}

              <div className="border-t border-slate-200 pt-4 space-y-3">
                <p className="text-sm text-slate-600 font-medium">
                  What would you like to do?
                </p>
                <div className="space-y-2">
                  <button
                    onClick={onStayLoggedIn}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-emerald-500 to-teal-500 text-white rounded-xl font-semibold hover:from-emerald-600 hover:to-teal-600 transition-all shadow-lg shadow-emerald-500/30"
                  >
                    <Shield className="w-5 h-5" />
                    Stay Logged In (Deny New Login)
                  </button>
                  <button
                    onClick={onLogout}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-slate-100 text-slate-700 rounded-xl font-semibold hover:bg-slate-200 transition-all"
                  >
                    <LogOut className="w-5 h-5" />
                    Logout This Session
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Shield className="w-5 h-5 text-white" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-slate-900 mb-1">
                      Active Session Detected
                    </h4>
                    <p className="text-sm text-slate-600">
                      Your account is currently logged in on another device. Only one active
                      session is allowed at a time for security reasons.
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <div className="flex items-center gap-3 mb-3">
                  <Clock className="w-5 h-5 text-slate-400" />
                  <p className="text-sm font-semibold text-slate-700">
                    Waiting for Response
                  </p>
                </div>
                <p className="text-sm text-slate-600">
                  The existing session has been notified. You can either wait for them
                  to respond, or force logout the other session to continue.
                </p>
              </div>

              <div className="border-t border-slate-200 pt-4 space-y-3">
                <p className="text-sm text-slate-600 font-medium">
                  What would you like to do?
                </p>
                <div className="space-y-2">
                  <button
                    onClick={onStayLoggedIn}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-red-500 to-rose-500 text-white rounded-xl font-semibold hover:from-red-600 hover:to-rose-600 transition-all shadow-lg shadow-red-500/30"
                  >
                    <LogOut className="w-5 h-5" />
                    Force Logout Other Session
                  </button>
                  <button
                    onClick={onLogout}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-slate-100 text-slate-700 rounded-xl font-semibold hover:bg-slate-200 transition-all"
                  >
                    Cancel & Logout
                  </button>
                </div>
              </div>
            </>
          )}

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <p className="text-xs text-slate-500 leading-relaxed">
              <span className="font-semibold text-slate-700">Security Note:</span> If you did not
              initiate this login attempt, please change your password immediately after securing
              your account.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
