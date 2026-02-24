import { ReactNode, useState, useEffect } from 'react';
import { Menu } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { IdleTimeoutWarning } from '../session/IdleTimeoutWarning';
import { SessionConflictModal } from '../session/SessionConflictModal';
import { SessionService } from '../../lib/session/session-service';
import { supabase } from '../../lib/supabase/client';
import type { User } from '../../lib/supabase/types';
import type { SessionData } from '../../lib/session/session-service';

interface DashboardLayoutProps {
  user: User | null;
  currentView: string;
  onNavigate: (view: string) => void;
  children: ReactNode;
}

export function DashboardLayout({
  user,
  currentView,
  onNavigate,
  children,
}: DashboardLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sessionConflict, setSessionConflict] = useState<SessionData | null>(null);
  const [conflictingSessionInfo, setConflictingSessionInfo] = useState<SessionData | null>(null);

  const handleNavigate = (view: string) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  useEffect(() => {
    if (!user) return;

    const checkForConflict = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) return;

      const { data: sessionData } = await supabase
        .from('user_sessions')
        .select('*')
        .eq('session_token', session.access_token)
        .in('conflict_status', ['challenged', 'pending'])
        .maybeSingle();

      if (sessionData) {
        setSessionConflict(sessionData);

        if (sessionData.conflicting_session_id) {
          const conflictingSession = await SessionService.getConflictingSession(sessionData.id);
          setConflictingSessionInfo(conflictingSession);
        }
      }
    };

    checkForConflict();

    const channel = supabase
      .channel('session-conflicts')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'user_sessions',
          filter: `user_id=eq.${user.id}`
        },
        async (payload) => {
          const updated = payload.new as SessionData;

          if (updated.conflict_status === 'challenged' || updated.conflict_status === 'pending') {
            setSessionConflict(updated);

            if (updated.conflicting_session_id) {
              const conflictingSession = await SessionService.getConflictingSession(updated.id);
              setConflictingSessionInfo(conflictingSession);
            }
          } else if (updated.conflict_status === 'none') {
            setSessionConflict(null);
            setConflictingSessionInfo(null);
          }

          if (updated.is_active === false) {
            const { data: { session } } = await supabase.auth.getSession();
            if (session) {
              const { data: currentSession } = await supabase
                .from('user_sessions')
                .select('id')
                .eq('session_token', session.access_token)
                .maybeSingle();

              if (currentSession && currentSession.id === updated.id) {
                await supabase.auth.signOut();
                window.location.href = '/';
              }
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const handleStayLoggedIn = async () => {
    if (!sessionConflict) return;

    const success = await SessionService.resolveConflictStayLoggedIn(sessionConflict.id);
    if (success) {
      setSessionConflict(null);
      setConflictingSessionInfo(null);
    }
  };

  const handleLogout = async () => {
    if (!sessionConflict) return;

    await SessionService.resolveConflictLogout(sessionConflict.id);
  };

  return (
    <div className="flex h-screen bg-slate-50">
      {/* Mobile Menu Button */}
      <button
        onClick={() => setMobileMenuOpen(true)}
        className="lg:hidden fixed top-4 left-4 z-50 p-3 bg-white rounded-xl shadow-lg border border-slate-200 hover:bg-slate-50 transition-all"
        aria-label="Open menu"
      >
        <Menu className="w-6 h-6 text-slate-700" />
      </button>

      {/* Mobile Overlay */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-40 transition-opacity"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <Sidebar
        user={user}
        currentView={currentView}
        onNavigate={handleNavigate}
        mobileMenuOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Main Content */}
      <main className="flex-1 overflow-auto w-full lg:w-auto">
        {children}
      </main>

      <IdleTimeoutWarning />

      {sessionConflict && (
        <SessionConflictModal
          isExistingSession={sessionConflict.conflict_status === 'challenged'}
          onStayLoggedIn={handleStayLoggedIn}
          onLogout={handleLogout}
          deviceInfo={
            conflictingSessionInfo
              ? {
                  browser: conflictingSessionInfo.device_fingerprint?.browser?.name,
                  os: conflictingSessionInfo.device_fingerprint?.os?.name,
                  device: conflictingSessionInfo.device_name,
                }
              : undefined
          }
        />
      )}
    </div>
  );
}
