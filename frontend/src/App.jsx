import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Layout from './components/Layout';
import Loader from './components/Loader';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import About from './pages/About';
import Assistant from './pages/Assistant';
import Contact from './pages/Contact';
import Dashboard from './pages/Dashboard';
import Detect from './pages/Detect';
import Diseases from './pages/Diseases';
import FarmMonitoring from './pages/FarmMonitoring';
import Gallery from './pages/Gallery';
import History from './pages/History';
import Home from './pages/Home';
import Login from './pages/Login';
import Profile from './pages/Profile';
import Reports from './pages/Reports';
import Results from './pages/Results';
import Settings from './pages/Settings';

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  return null;
}

/** Keeps authenticated users away from the login screen. */
function PublicOnly({ children }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  if (loading) return <Loader page label="Checking your session…" />;
  if (isAuthenticated) return <Navigate to={from} replace />;
  return children;
}

function AppRoutes() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />

        <Route element={<Layout />}>
          <Route index element={<Home />} />

          <Route path="dashboard" element={<ProtectedRoute />}>
            <Route index element={<Dashboard />} />
          </Route>
          <Route path="detect" element={<ProtectedRoute />}>
            <Route index element={<Detect />} />
          </Route>
          <Route path="results" element={<ProtectedRoute />}>
            <Route index element={<Results />} />
            <Route path=":id" element={<Results />} />
          </Route>
          <Route path="diseases" element={<ProtectedRoute />}>
            <Route index element={<Diseases />} />
          </Route>
          <Route path="gallery" element={<Gallery />} />
          <Route path="assistant" element={<ProtectedRoute />}>
            <Route index element={<Assistant />} />
          </Route>
          <Route path="history" element={<ProtectedRoute />}>
            <Route index element={<History />} />
          </Route>
          <Route path="farm" element={<ProtectedRoute />}>
            <Route index element={<FarmMonitoring />} />
          </Route>
          <Route path="reports" element={<ProtectedRoute />}>
            <Route index element={<Reports />} />
          </Route>
          <Route path="profile" element={<ProtectedRoute />}>
            <Route index element={<Profile />} />
          </Route>
          <Route path="settings" element={<ProtectedRoute />}>
            <Route index element={<Settings />} />
          </Route>

          <Route path="about" element={<About />} />
          <Route path="contact" element={<Contact />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
