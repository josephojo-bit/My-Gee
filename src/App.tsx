import {useCallback, useEffect, useState} from 'react';
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  matchPath,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import {AppShell} from './components/AppShell';
import {AuthProvider, useAuth} from './components/AuthContext';
import {ErrorBoundary} from './components/ErrorBoundary';
import {OfflineBanner} from './components/OfflineBanner';
import {ThemeProvider} from './components/ThemeContext';
import {ToastProvider} from './components/Toast';
import {BrandMark, Card, ErrorState, LoadingState} from './components/UiPrimitives';
import {
  clearPendingInvite,
  readPendingInvite,
  savePendingInvite,
} from './lib/inviteStorage';
import {callRpc} from './lib/rpc';
import {isSupabaseConfigured} from './lib/supabase';
import {AuthScreen} from './screens/AuthScreen';
import {CircleDetailScreen} from './screens/CircleDetailScreen';
import {CirclesScreen} from './screens/CirclesScreen';
import {ConnectGeeScreen} from './screens/ConnectGeeScreen';
import {HomeScreen} from './screens/HomeScreen';
import {JoinCircleScreen} from './screens/JoinCircleScreen';
import {ProfileScreen} from './screens/ProfileScreen';
import {RecipientCodeScreen} from './screens/RecipientCodeScreen';
import {RecipientConfirmScreen} from './screens/RecipientConfirmScreen';
import {RemindersScreen} from './screens/RemindersScreen';
import type {MyCircle} from './types/mygee';

function SetupMissingNotice() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-4 py-8">
      <Card className="w-full max-w-md p-6 text-center">
        <BrandMark className="mx-auto w-14 h-auto" />
        <h1 className="mt-4 text-xl font-bold text-[var(--text)]">Connect Supabase to start</h1>
        <p className="mt-2 text-sm leading-relaxed text-[var(--text-2)]">
          Set{' '}
          <code className="rounded bg-[var(--surface-subtle)] px-1.5 py-0.5 text-xs text-[var(--text)]">
            VITE_SUPABASE_URL
          </code>{' '}
          and{' '}
          <code className="rounded bg-[var(--surface-subtle)] px-1.5 py-0.5 text-xs text-[var(--text)]">
            VITE_SUPABASE_ANON_KEY
          </code>{' '}
          (or fill in{' '}
          <code className="rounded bg-[var(--surface-subtle)] px-1.5 py-0.5 text-xs text-[var(--text)]">
            src/supabaseConfig.ts
          </code>
          ).
        </p>
      </Card>
    </div>
  );
}

function MyGeeRoutes() {
  const {pathname} = useLocation();
  const navigate = useNavigate();
  const {
    user,
    isProfileComplete,
    authLoading,
    profileLoading,
    profileError,
    refreshProfile,
  } = useAuth();

  const [circles, setCircles] = useState<MyCircle[]>([]);
  const [circlesLoading, setCirclesLoading] = useState<boolean>(false);
  const [circlesError, setCirclesError] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const joinMatch = matchPath('/join/:code', pathname);
  const routeJoinCode = joinMatch?.params.code
    ? decodeURIComponent(joinMatch.params.code).trim().toUpperCase()
    : null;

  useEffect(() => {
    if (routeJoinCode) {
      savePendingInvite(routeJoinCode);
    }
  }, [routeJoinCode]);

  const pendingInviteCode = routeJoinCode || readPendingInvite();

  const loadCircles = useCallback(async () => {
    if (!user || !isProfileComplete) return;
    setCirclesLoading(true);
    setCirclesError(null);
    const {data, error} = await callRpc<MyCircle[]>('list_my_circles');
    setCirclesLoading(false);

    if (error) {
      setCirclesError(error);
      return;
    }
    setCircles(Array.isArray(data) ? data : []);
  }, [isProfileComplete, user]);

  const loadUnreadCount = useCallback(async () => {
    if (!user || !isProfileComplete) return;
    const {data, error} = await callRpc<number>('unread_reminder_count');
    if (!error && typeof data === 'number') {
      setUnreadCount(data);
    }
  }, [isProfileComplete, user]);

  useEffect(() => {
    if (user && isProfileComplete) {
      void loadCircles();
      void loadUnreadCount();
      const handleFocus = () => {
        if (document.visibilityState === 'visible') {
          void loadUnreadCount();
        }
      };
      window.addEventListener('focus', handleFocus);
      document.addEventListener('visibilitychange', handleFocus);
      const intervalId = window.setInterval(() => {
        void loadUnreadCount();
      }, 60000);
      return () => {
        window.removeEventListener('focus', handleFocus);
        document.removeEventListener('visibilitychange', handleFocus);
        window.clearInterval(intervalId);
      };
    } else {
      setCircles([]);
      setUnreadCount(0);
    }
  }, [isProfileComplete, loadCircles, loadUnreadCount, user]);

  if (!isSupabaseConfigured) {
    return <SetupMissingNotice />;
  }

  // Loading state while session is being checked
  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-4">
        <div className="w-full max-w-sm">
          <LoadingState message="Checking your session..." />
        </div>
      </div>
    );
  }

  // Redirect rule 1: signed out -> /welcome
  if (!user) {
    return (
      <Routes>
        <Route path="/welcome" element={<AuthScreen pendingInviteCode={pendingInviteCode} />} />
        <Route path="*" element={<Navigate to="/welcome" replace />} />
      </Routes>
    );
  }

  // Loading state while profile completeness is checked
  if (profileLoading && !isProfileComplete) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-4">
        <div className="w-full max-w-sm">
          <LoadingState message="Loading your profile..." />
        </div>
      </div>
    );
  }

  if (profileError && !isProfileComplete) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg)] px-4">
        <div className="w-full max-w-sm">
          <ErrorState message={profileError} onRetry={refreshProfile} />
        </div>
      </div>
    );
  }

  // Redirect rule 2: signed in, profile incomplete -> /profile-setup
  if (!isProfileComplete) {
    return (
      <Routes>
        <Route
          path="/profile-setup"
          element={
            <ProfileScreen
              onboardingMode
              pendingInviteCode={pendingInviteCode}
              onCompleted={() => {
                const saved = readPendingInvite();
                if (saved) {
                  navigate(`/join/${encodeURIComponent(saved)}`, {replace: true});
                } else {
                  clearPendingInvite();
                  navigate('/circles', {replace: true});
                }
              }}
            />
          }
        />
        <Route path="*" element={<Navigate to="/profile-setup" replace />} />
      </Routes>
    );
  }

  // Redirect rule 3: signed in + complete profile
  const savedInvite = readPendingInvite();
  if (savedInvite && !joinMatch) {
    return <Navigate to={`/join/${encodeURIComponent(savedInvite)}`} replace />;
  }

  const circleMatch =
    matchPath('/circles/:circleId/:tab', pathname) ??
    matchPath('/circles/:circleId', pathname);
  const isJoinRoute = pathname === '/join' || Boolean(joinMatch);
  const isConfirmRoute = Boolean(matchPath('/gee/:assignmentId/confirm', pathname));
  const isCodeRoute = Boolean(matchPath('/gee/:assignmentId/code', pathname));
  const isConnectRoute = Boolean(matchPath('/gee/:assignmentId', pathname));
  const pageTitle =
    pathname === '/circles'
      ? 'Circles'
      : circleMatch?.params.circleId
        ? circles.find((c) => c.circle_id === circleMatch.params.circleId)?.name || 'Circle'
        : pathname === '/reminders'
          ? 'Reminders'
          : pathname === '/profile'
            ? 'Profile'
            : isConfirmRoute
              ? 'Confirm'
              : isCodeRoute
                ? 'Gee Code'
                : isConnectRoute
                  ? 'Connect'
                  : isJoinRoute
                    ? 'Join Circle'
                    : 'My Gee';

  return (
    <AppShell unreadCount={unreadCount} pageTitle={pageTitle}>
      <Routes>
        <Route path="/welcome" element={<Navigate to="/" replace />} />
        <Route path="/profile-setup" element={<Navigate to="/" replace />} />
        <Route
          path="/"
          element={
            <HomeScreen
              circles={circles}
              circlesLoading={circlesLoading}
              circlesError={circlesError}
              unreadCount={unreadCount}
              onReloadCircles={loadCircles}
              onRefreshUnread={loadUnreadCount}
            />
          }
        />
        <Route
          path="/circles"
          element={
            <CirclesScreen
              circles={circles}
              loading={circlesLoading}
              error={circlesError}
              onReload={loadCircles}
            />
          }
        />
        <Route
          path="/circles/:circleId"
          element={
            <CircleDetailScreen
              circles={circles}
              circlesLoading={circlesLoading}
              onReloadCircles={loadCircles}
            />
          }
        />
        <Route
          path="/circles/:circleId/:tab"
          element={
            <CircleDetailScreen
              circles={circles}
              circlesLoading={circlesLoading}
              onReloadCircles={loadCircles}
            />
          }
        />
        <Route
          path="/reminders"
          element={<RemindersScreen onUnreadChanged={loadUnreadCount} />}
        />
        <Route path="/profile" element={<ProfileScreen />} />
        <Route path="/gee/:assignmentId" element={<ConnectGeeScreen circles={circles} />} />
        <Route
          path="/gee/:assignmentId/confirm"
          element={<RecipientConfirmScreen circles={circles} />}
        />
        <Route
          path="/gee/:assignmentId/code"
          element={<RecipientCodeScreen circles={circles} />}
        />
        <Route path="/join" element={<JoinCircleScreen onJoined={loadCircles} />} />
        <Route path="/join/:code" element={<JoinCircleScreen onJoined={loadCircles} />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ErrorBoundary>
        <BrowserRouter>
          <ToastProvider>
            <AuthProvider>
              <OfflineBanner />
              <MyGeeRoutes />
            </AuthProvider>
          </ToastProvider>
        </BrowserRouter>
      </ErrorBoundary>
    </ThemeProvider>
  );
}
