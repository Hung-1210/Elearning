import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useParams, useNavigate } from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { useLayoutStore } from './store/layoutStore';
import { applyAppearanceToDom } from './pages/settings/settingsConfig';
import { classApi } from './api';
import { refreshAccessTokenSingleFlight } from './api/axios';

// Pages (code-split by route to keep initial bundle small)
import LoginPage from './pages/auth/LoginPage';
const LandingPage = lazy(() => import('./pages/landing/LandingPage'));
const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage'));
const ClassPage = lazy(() => import('./pages/class/ClassPage'));
const MeetingRoom = lazy(() => import('./pages/meeting/MeetingRoom'));
const DocumentsPage = lazy(() => import('./pages/documents/DocumentsPage'));
const FaceProfilePage = lazy(() => import('./pages/face/FaceProfilePage'));
const SettingsPage = lazy(() => import('./pages/settings/SettingsPage'));
const CreateExamWizard = lazy(() =>
  import('./pages/exam/CreateExamWizard').then((m) => ({ default: m.CreateExamWizard })),
);
const LiveMonitorPage = lazy(() =>
  import('./pages/exam/LiveMonitorPage').then((m) => ({ default: m.LiveMonitorPage })),
);
const GradingResultsPage = lazy(() =>
  import('./pages/exam/GradingResultsPage').then((m) => ({ default: m.GradingResultsPage })),
);
const ExamViolationsPage = lazy(() =>
  import('./pages/exam/ExamViolationsPage').then((m) => ({ default: m.ExamViolationsPage })),
);
const PrecheckRoomPage = lazy(() =>
  import('./pages/exam/PrecheckRoomPage').then((m) => ({ default: m.PrecheckRoomPage })),
);
const ExamTakingPage = lazy(() =>
  import('./pages/exam/ExamTakingPage').then((m) => ({ default: m.ExamTakingPage })),
);
const ExamResultPage = lazy(() =>
  import('./pages/exam/ExamResultPage').then((m) => ({ default: m.ExamResultPage })),
);

// Protected route wrapper
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function AuthRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore();
  if (isAuthenticated) return <Navigate to="/" replace />;
  return <>{children}</>;
}

// Show LandingPage for visitors and DashboardPage for authenticated users at "/"
function HomeRoute() {
  const { isAuthenticated } = useAuthStore();
  return isAuthenticated ? <DashboardPage /> : <LandingPage />;
}

// Join class via invite link
function JoinClassRedirect() {
  const { inviteCode } = useParams<{ inviteCode: string }>();
  const navigate = useNavigate();

  useEffect(() => {
    if (!inviteCode) { navigate('/'); return; }
    classApi.join(inviteCode)
      .then((res) => {
        const data = (res.data as { data: { classId: number } }).data;
        navigate(`/class/${data.classId}`);
      })
      .catch(() => navigate('/'));
  }, [inviteCode]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--color-bg)' }}>
      <div style={{ textAlign: 'center' }}>
        <div className="spinner" style={{ width: 32, height: 32, borderWidth: 3, margin: '0 auto 16px' }} />
        <div style={{ color: 'var(--color-text-muted)' }}>Đang tham gia lớp học...</div>
      </div>
    </div>
  );
}

// Loading screen
function LoadingScreen() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', background: 'var(--color-bg)' }}>
      <div className="spinner" style={{ width: 32, height: 32, borderWidth: 3 }} />
    </div>
  );
}

export default function App() {
  const { user, logout } = useAuthStore();
  const { theme, primaryColor, sidebarBg, density, radius, loadUserPreferences } = useLayoutStore();
  const [loading, setLoading] = React.useState(true);

  // Load saved appearance & notification preferences whenever logged-in user changes
  useEffect(() => {
    loadUserPreferences(user?.userId ?? null);
  }, [user?.userId]);

  // Apply appearance & listen to OS theme changes when theme === 'system'
  useEffect(() => {
    const sync = () =>
      applyAppearanceToDom({ theme, primaryColor, sidebarBg, density, radius });
    sync();
    if (theme !== 'system' || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, [theme, primaryColor, sidebarBg, density, radius]);

  // On mount, try to refresh access token silently using shared single-flight promise
  useEffect(() => {
    let active = true;
    const tryRefresh = async () => {
      const result = await refreshAccessTokenSingleFlight();
      if (!active) return;
      // Only clear persisted session on genuine 401/403 (never on transient network/restart error)
      if (result.status === 'unauthorized') {
        logout();
      }
      setLoading(false);
    };
    void tryRefresh();
    return () => {
      active = false;
    };
  }, []);

  if (loading) return <LoadingScreen />;

  return (
    <BrowserRouter>
      <Suspense fallback={<LoadingScreen />}>
        <Routes>
        {/* Public */}
        <Route path="/welcome" element={<LandingPage />} />
        <Route path="/login" element={<AuthRoute><LoginPage /></AuthRoute>} />

        {/* Home: Landing Page for guests, Dashboard for logged-in users */}
        <Route path="/" element={<HomeRoute />} />
        <Route path="/documents" element={<ProtectedRoute><DocumentsPage /></ProtectedRoute>} />
        <Route path="/face-profile" element={<ProtectedRoute><FaceProfilePage /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
        <Route path="/class/:id" element={<ProtectedRoute><ClassPage /></ProtectedRoute>} />
        <Route path="/class/:classId/meet/:meetingCode" element={<ProtectedRoute><MeetingRoom /></ProtectedRoute>} />
        <Route path="/join/:inviteCode" element={<ProtectedRoute><JoinClassRedirect /></ProtectedRoute>} />

        {/* Exam Module Routes */}
        <Route path="/class/:classId/exam/create" element={<ProtectedRoute><CreateExamWizard /></ProtectedRoute>} />
        <Route path="/exam/:examId/monitor" element={<ProtectedRoute><LiveMonitorPage /></ProtectedRoute>} />
        <Route path="/exam/:examId/grading" element={<ProtectedRoute><GradingResultsPage /></ProtectedRoute>} />
        <Route path="/exam/:examId/violations" element={<ProtectedRoute><ExamViolationsPage /></ProtectedRoute>} />
        <Route path="/exam/:examId/precheck" element={<ProtectedRoute><PrecheckRoomPage /></ProtectedRoute>} />
        <Route path="/exam/:examId/take/:attemptId" element={<ProtectedRoute><ExamTakingPage /></ProtectedRoute>} />
        <Route path="/exam/:examId/result/:attemptId" element={<ProtectedRoute><ExamResultPage /></ProtectedRoute>} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
