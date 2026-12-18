import { useEffect, useRef, useState } from 'react';
import { Routes, Route, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { isLoggedIn, setToken } from './api';
import JobsList from './pages/JobsList';
import JobDetail from './pages/JobDetail';
import AdminLogin from './pages/AdminLogin';
import AdminDashboard from './pages/AdminDashboard';
import AdminJobForm from './pages/AdminJobForm';
import JobAssistant from './components/JobAssistant';
import FreelanceHub from './pages/FreelanceHub';

function Navbar() {
  const navigate = useNavigate();
  const loggedIn = isLoggedIn();
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const handleAppInstalled = () => {
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const installApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  const logout = () => {
    setToken(null);
    navigate('/');
  };

  return (
    <nav className="navbar">
      <NavLink to="/" className="logo">
        Recruit<span>Hub</span>
      </NavLink>
      <div className="nav-links">
        <NavLink to="/" end>
          Jobs
        </NavLink>
        <NavLink to="/freelance">Freelance</NavLink>
        {installPrompt && (
          <button type="button" className="btn btn-primary btn-sm" onClick={installApp}>
            Install App
          </button>
        )}
        {loggedIn ? (
          <>
            <NavLink to="/admin">Dashboard</NavLink>
            <button className="btn btn-ghost btn-sm" onClick={logout}>
              Logout
            </button>
          </>
        ) : (
          <NavLink to="/admin/login">Admin</NavLink>
        )}
      </div>
    </nav>
  );
}

function RequireAuth({ children }) {
  if (!isLoggedIn()) {
    window.location.href = '/admin/login';
    return null;
  }
  return children;
}

export default function App() {
  const location = useLocation();
  const mainRef = useRef(null);

  useEffect(() => {
    if (mainRef.current) mainRef.current.focus();
  }, [location.pathname]);

  return (
    <div className="app">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <Navbar />
      <main id="main-content" ref={mainRef} className="container" tabIndex="-1">
        <Routes>
          <Route path="/" element={<JobsList />} />
          <Route path="/jobs/:id" element={<JobDetail />} />
          <Route path="/freelance" element={<FreelanceHub />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route
            path="/admin"
            element={
              <RequireAuth>
                <AdminDashboard />
              </RequireAuth>
            }
          />
          <Route
            path="/admin/jobs/new"
            element={
              <RequireAuth>
                <AdminJobForm />
              </RequireAuth>
            }
          />
          <Route
            path="/admin/jobs/:id/edit"
            element={
              <RequireAuth>
                <AdminJobForm />
              </RequireAuth>
            }
          />
        </Routes>
      </main>
      <JobAssistant />
    </div>
  );
}
