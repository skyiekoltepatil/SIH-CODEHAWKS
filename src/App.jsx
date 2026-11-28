import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import MainLayout from './components/MainLayout';
import Home from './pages/Home';
import About from './pages/About';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsOfService from './pages/TermsOfService';
import Schemes from './pages/Schemes';
import SchemeDetails from './pages/SchemeDetails';
import Services from './pages/Services';
import Dashboard from './pages/Dashboard/Dashboard';
import BcDashboard from './pages/Dashboard/BcDashboard';
import { FontProvider } from './components/ui';
import { BCAuthProvider } from './context/BCAuthContext';
import Applications from './pages/Dashboard/Applications';
import Profile from './pages/Dashboard/Profile';
import AIAssistant from './pages/Dashboard/AIAssistant';
import VirtualIdCard from './pages/Dashboard/VirtualIdCard';
import DashboardOverview from './pages/Dashboard/DashboardOverview';
import SchemeApplication from './pages/Dashboard/SchemeApplication';
import CitizenProfile from './pages/Dashboard/CitizenProfile';

import AuditLogs from './pages/Dashboard/AuditLogs';
import Faq from './pages/Dashboard/Faq';
import Benefits from './pages/Dashboard/Benefits';
import DataTransfer from './pages/Dashboard/DataTransfer';
import Notifications from './pages/Dashboard/Notifications';
import DashboardSchemes from './pages/Dashboard/Schemes';

import Login from './pages/Login';
import MockSite from './pages/Demo/MockSite';
import MockSiteSSO from './pages/Demo/MockSiteSSO';
import MockSiteLookup from './pages/Demo/MockSiteLookup';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { PortalOpsProvider } from './context/PortalOpsContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import AuditToast from './components/AuditToast';
import './components/AuditToast.css';

import OfficerShell from './pages/Officer/OfficerShell';
import OfficerGrievances from './pages/Officer/OfficerGrievances';
import AdminShell from './pages/Admin/AdminShell';

import PortalDashboardOverview from './pages/PortalModules/PortalDashboardOverview';
import PortalApplicationsPage from './pages/PortalModules/PortalApplicationsPage';
import PortalCitizensPage from './pages/PortalModules/PortalCitizensPage';
import PortalVerificationHub from './pages/PortalModules/PortalVerificationHub';
import PortalDataTransferPage from './pages/PortalModules/PortalDataTransferPage';
import PortalReportsPage from './pages/PortalModules/PortalReportsPage';
import PortalNotificationsPage from './pages/PortalModules/PortalNotificationsPage';
import PortalSchemesPage from './pages/PortalModules/PortalSchemesPage';
import PortalUsersPage from './pages/PortalModules/PortalUsersPage';
import PortalAuditLogsPage from './pages/PortalModules/PortalAuditLogsPage';
import PortalSettingsPage from './pages/PortalModules/PortalSettingsPage';
import PortalProfilePage from './pages/PortalModules/PortalProfilePage';

import { useEffect, useState } from 'react';

function App() {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    try {
      const a11y = localStorage.getItem('a11ySettings');
      if (a11y) {
        const activeSettings = JSON.parse(a11y);
        for (const setting in activeSettings) {
          if (activeSettings[setting]) {
            document.body.classList.add(`a11y-${setting}`);
          }
        }
      }
    } catch (e) {
      console.error('Failed to load a11y settings', e);
    }
  }, []);

  return (
    <FontProvider>
    <AuthProvider>
      <PortalOpsProvider>
      <ErrorBoundary>
        <Router>
          {isOffline && (
            <div style={{ backgroundColor: '#ffcc00', padding: '10px', textAlign: 'center', color: '#000', fontWeight: 'bold', zIndex: 9999, position: 'relative' }}>
              You are currently offline. Changes will be saved locally and synced when you reconnect.
            </div>
          )}
          <AuditToast />
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Login initialMode="signup" />} />

            {/* Dedicated Department Officer Portal (Officer Role Only) */}
            <Route
              path="/officer"
              element={
                <ProtectedRoute allowedRoles={['officer']} requiredRole="officer">
                  <OfficerShell />
                </ProtectedRoute>
              }
            >
              <Route index element={<PortalDashboardOverview roleMode="officer" />} />
              <Route path="citizens" element={<PortalCitizensPage roleLabel="Officer" canAdd={false} />} />
              <Route path="applications" element={<PortalApplicationsPage roleLabel="Officer" />} />
              <Route path="queue" element={<PortalApplicationsPage roleLabel="Officer" />} />
              <Route path="schemes" element={<PortalSchemesPage roleLabel="Officer" canCreate={true} canManage={false} />} />
              <Route path="verification" element={<PortalVerificationHub roleLabel="Officer" />} />
              <Route path="kyc" element={<PortalVerificationHub roleLabel="Officer" />} />
              <Route path="data-transfer" element={<PortalDataTransferPage roleLabel="Officer" />} />
              <Route path="transfers" element={<PortalDataTransferPage roleLabel="Officer" />} />
              <Route path="reports" element={<PortalReportsPage roleLabel="Officer" />} />
              <Route path="users" element={<PortalUsersPage roleLabel="Officer" />} />
              <Route path="audit" element={<PortalAuditLogsPage roleLabel="Officer" />} />
              <Route path="notifications" element={<PortalNotificationsPage roleLabel="Officer" canCreate={true} />} />
              <Route path="profile" element={<PortalProfilePage roleLabel="Officer" />} />
              <Route path="settings" element={<PortalSettingsPage roleLabel="Officer" />} />
              <Route path="grievances" element={<OfficerGrievances />} />
            </Route>

            {/* Dedicated Root Admin Control Plane (Admin Role Only) */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']} requiredRole="admin">
                  <AdminShell />
                </ProtectedRoute>
              }
            >
              <Route index element={<PortalDashboardOverview roleMode="admin" />} />
              <Route path="applications" element={<PortalApplicationsPage roleLabel="Admin" />} />
              <Route path="citizens" element={<PortalCitizensPage roleLabel="Admin" canAdd={true} />} />
              <Route path="schemes" element={<PortalSchemesPage roleLabel="Admin" readOnly={false} />} />
              <Route path="verification" element={<PortalVerificationHub roleLabel="Admin" />} />
              <Route path="data-transfer" element={<PortalDataTransferPage roleLabel="Admin" />} />
              <Route path="departments" element={<PortalDataTransferPage roleLabel="Admin" />} />
              <Route path="reports" element={<PortalReportsPage roleLabel="Admin" />} />
              <Route path="users" element={<PortalUsersPage />} />
              <Route path="notifications" element={<PortalNotificationsPage roleLabel="Admin" canCreate={true} />} />
              <Route path="audit" element={<PortalAuditLogsPage />} />
              <Route path="profile" element={<PortalProfilePage roleLabel="Admin" />} />
              <Route path="settings" element={<PortalSettingsPage />} />
              <Route path="security" element={<PortalSettingsPage />} />
            </Route>

            <Route path="/" element={<MainLayout />}>
              <Route index element={<Home />} />
              <Route path="about" element={<About />} />
              <Route path="schemes" element={<Schemes />} />
              <Route path="schemes/:schemeId" element={<SchemeDetails />} />
              <Route path="services" element={<Services />} />
              <Route path="faqs" element={<Faq />} />
              <Route path="privacy-policy" element={<PrivacyPolicy />} />
              <Route path="terms-of-service" element={<TermsOfService />} />

              <Route
                path="dashboard"
                element={
                  <ProtectedRoute allowedRoles={['citizen']} requiredRole="citizen">
                    <BCAuthProvider>
                      <Dashboard />
                    </BCAuthProvider>
                  </ProtectedRoute>
                }
              >
                <Route index element={<BcDashboard />} />
                <Route path="overview" element={<DashboardOverview />} />
                <Route path="applications" element={<Applications />} />
                <Route path="profile" element={<Profile />} />
                <Route path="citizen-profile" element={<CitizenProfile />} />
                <Route path="audit-log" element={<AuditLogs />} />
                <Route path="benefits" element={<Benefits />} />
                <Route path="data-transfer" element={<DataTransfer />} />
                <Route path="notifications" element={<Notifications />} />
                <Route path="schemes" element={<DashboardSchemes />} />
                <Route path="ai-assistant" element={<AIAssistant />} />
                <Route path="id-card" element={<VirtualIdCard />} />
                <Route path="apply/:schemeId" element={<SchemeApplication />} />
                <Route path="faqs" element={<Faq />} />
              </Route>

              {/* Mock Sites Demo Routes */}
              <Route path="mock-b" element={<MockSite siteName="Mock Site B" collectionName="mock_site_b" />} />
              <Route path="mock-c" element={<MockSiteLookup siteName="Mock Site C" />} />
              <Route path="mock-d" element={<MockSiteSSO siteName="Mock Site D" />} />
            </Route>
          </Routes>
        </Router>
      </ErrorBoundary>
      </PortalOpsProvider>
    </AuthProvider>
    </FontProvider>
  );
}

export default App;
