import React, { useEffect } from 'react';
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
} from 'react-router-dom';
import { useAuthStore } from './store/authStore';
import { usePortfolioStore } from './store/portfolioStore';
import { Layout } from './components/Layout';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { PerformancePage } from './pages/PerformancePage';
import { DividendsPage } from './pages/DividendsPage';
import { TradesPage } from './pages/TradesPage';
import { AllocationPage } from './pages/AllocationPage';
import { TaxReportPage } from './pages/TaxReportPage';
import { StockDetailPage } from './pages/StockDetailPage';

// ─── Auth Guard ───────────────────────────────────────────────────────────────

interface PrivateRouteProps {
  children: React.ReactNode;
}

const PrivateRoute: React.FC<PrivateRouteProps> = ({ children }) => {
  const { isAuthenticated } = useAuthStore();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Layout>{children}</Layout>;
};

// ─── Price auto-fetch on mount ────────────────────────────────────────────────

const PriceAutoFetch: React.FC = () => {
  const { fetchAllPrices, lastPriceUpdate } = usePortfolioStore();
  const { isAuthenticated } = useAuthStore();

  useEffect(() => {
    if (!isAuthenticated) return;

    // Fetch prices if they haven't been fetched in the last 10 minutes
    const TEN_MINUTES = 10 * 60 * 1000;
    const shouldFetch =
      !lastPriceUpdate ||
      Date.now() - new Date(lastPriceUpdate).getTime() > TEN_MINUTES;

    if (shouldFetch) {
      fetchAllPrices().catch(console.error);
    }
  }, [isAuthenticated]);

  return null;
};

// ─── Session initializer ──────────────────────────────────────────────────────

const SessionInit: React.FC = () => {
  const { initialize } = useAuthStore();
  useEffect(() => { initialize?.(); }, []);
  return null;
};

// ─── App ──────────────────────────────────────────────────────────────────────

const App: React.FC = () => {
  return (
    <Router>
      <SessionInit />
      <PriceAutoFetch />
      <Routes>
        {/* Public */}
        <Route path="/" element={<LandingWithRedirect />} />
        <Route path="/login" element={<LoginWithRedirect />} />
        <Route path="/register" element={<RegisterWithRedirect />} />

        {/* Protected */}
        <Route
          path="/dashboard"
          element={
            <PrivateRoute>
              <DashboardPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/performance"
          element={
            <PrivateRoute>
              <PerformancePage />
            </PrivateRoute>
          }
        />
        <Route
          path="/dividends"
          element={
            <PrivateRoute>
              <DividendsPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/trades"
          element={
            <PrivateRoute>
              <TradesPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/allocation"
          element={
            <PrivateRoute>
              <AllocationPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/tax"
          element={
            <PrivateRoute>
              <TaxReportPage />
            </PrivateRoute>
          }
        />

        <Route
          path="/stock/:symbol"
          element={
            <PrivateRoute>
              <StockDetailPage />
            </PrivateRoute>
          }
        />

        {/* Default redirect */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
};

const LandingWithRedirect: React.FC = () => {
  const { isAuthenticated } = useAuthStore();
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <LandingPage />;
};

const LoginWithRedirect: React.FC = () => {
  const { isAuthenticated } = useAuthStore();
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <LoginPage initialMode="login" />;
};

const RegisterWithRedirect: React.FC = () => {
  const { isAuthenticated } = useAuthStore();
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return <LoginPage initialMode="register" />;
};

export default App;
