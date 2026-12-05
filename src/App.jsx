import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import MainLayout from "./components/MainLayout";
import Home from "./pages/Home";
import Login from "./pages/Login";
import { FontProvider } from "./components/ui";
import { BCAuthProvider } from "./context/BCAuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import { PortalOpsProvider } from "./context/PortalOpsContext";
import { ErrorBoundary } from "./components/ErrorBoundary";
import AuditToast from "./components/AuditToast";
import "./components/AuditToast.css";

// Lazy-load secondary routes and heavy role workspaces for fast mobile startup
const About = lazy(() => import("./pages/About"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const TermsOfService = lazy(() => import("./pages/TermsOfService"));
const Schemes = lazy(() => import("./pages/Schemes"));
const SchemeDetails = lazy(() => import("./pages/SchemeDetails"));
const Services = lazy(() => import("./pages/Services"));
const Dashboard = lazy(() => import("./pages/Dashboard/Dashboard"));
const BcDashboard = lazy(() => import("./pages/Dashboard/BcDashboard"));
const Applications = lazy(() => import("./pages/Dashboard/Applications"));
const Profile = lazy(() => import("./pages/Dashboard/Profile"));
const AIAssistant = lazy(() => import("./pages/Dashboard/AIAssistant"));
const VirtualIdCard = lazy(() => import("./pages/Dashboard/VirtualIdCard"));
const DashboardOverview = lazy(
  () => import("./pages/Dashboard/DashboardOverview"),
);
const SchemeApplication = lazy(
  () => import("./pages/Dashboard/SchemeApplication"),
);
const CitizenProfile = lazy(() => import("./pages/Dashboard/CitizenProfile"));
const AuditLogs = lazy(() => import("./pages/Dashboard/AuditLogs"));
const Faq = lazy(() => import("./pages/Dashboard/Faq"));
const Benefits = lazy(() => import("./pages/Dashboard/Benefits"));
const DataTransfer = lazy(() => import("./pages/Dashboard/DataTransfer"));
const Notifications = lazy(() => import("./pages/Dashboard/Notifications"));
const DashboardSchemes = lazy(() => import("./pages/Dashboard/Schemes"));
const MockSite = lazy(() => import("./pages/Demo/MockSite"));
const MockSiteSSO = lazy(() => import("./pages/Demo/MockSiteSSO"));
const MockSiteLookup = lazy(() => import("./pages/Demo/MockSiteLookup"));
const OfficerShell = lazy(() => import("./pages/Officer/OfficerShell"));
const OfficerGrievances = lazy(
  () => import("./pages/Officer/OfficerGrievances"),
);
const AdminShell = lazy(() => import("./pages/Admin/AdminShell"));
const PortalDashboardOverview = lazy(
  () => import("./pages/PortalModules/PortalDashboardOverview"),
);
const PortalApplicationsPage = lazy(
  () => import("./pages/PortalModules/PortalApplicationsPage"),
);
const PortalCitizensPage = lazy(
  () => import("./pages/PortalModules/PortalCitizensPage"),
);
const PortalVerificationHub = lazy(
  () => import("./pages/PortalModules/PortalVerificationHub"),
);
const PortalDataTransferPage = lazy(
  () => import("./pages/PortalModules/PortalDataTransferPage"),
);
const PortalReportsPage = lazy(
  () => import("./pages/PortalModules/PortalReportsPage"),
);
const PortalNotificationsPage = lazy(
  () => import("./pages/PortalModules/PortalNotificationsPage"),
);
const PortalSchemesPage = lazy(
  () => import("./pages/PortalModules/PortalSchemesPage"),
);
const PortalUsersPage = lazy(
  () => import("./pages/PortalModules/PortalUsersPage"),
);
const PortalAuditLogsPage = lazy(
  () => import("./pages/PortalModules/PortalAuditLogsPage"),
);
const PortalSettingsPage = lazy(
  () => import("./pages/PortalModules/PortalSettingsPage"),
);
const PortalProfilePage = lazy(
  () => import("./pages/PortalModules/PortalProfilePage"),
);

function RouteLoader() {
  return (
    <div className="flex min-h-[40dvh] w-full items-center justify-center p-8 text-[14px] font-medium text-ink-500 dark:text-ink-400">
      <div className="flex items-center gap-3">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
        <span>Loading workspace...</span>
      </div>
    </div>
  );
}

function App() {
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    try {
      const a11y = localStorage.getItem("a11ySettings");
      if (a11y) {
        const activeSettings = JSON.parse(a11y);
        for (const setting in activeSettings) {
          if (activeSettings[setting]) {
            document.body.classList.add(`a11y-${setting}`);
          }
        }
      }
    } catch (e) {
      console.error("Failed to load a11y settings", e);
    }
  }, []);

  return (
    <FontProvider>
      <AuthProvider>
        <PortalOpsProvider>
          <ErrorBoundary>
            <Router>
              {isOffline && (
                <div
                  style={{
                    backgroundColor: "#ffcc00",
                    padding: "10px",
                    textAlign: "center",
                    color: "#000",
                    fontWeight: "bold",
                    zIndex: 9999,
                    position: "relative",
                  }}
                >
                  You are currently offline. Changes will be saved locally and
                  synced when you reconnect.
                </div>
              )}
              <AuditToast />
              <Suspense fallback={<RouteLoader />}>
                <Routes>
                  <Route path="/login" element={<Login />} />
                  <Route
                    path="/register"
                    element={<Login initialMode="signup" />}
                  />

                  {/* Dedicated Department Officer Portal (Officer Role Only) */}
                  <Route
                    path="/officer"
                    element={
                      <ProtectedRoute
                        allowedRoles={["officer", "admin"]}
                        requiredRole="officer"
                      >
                        <OfficerShell />
                      </ProtectedRoute>
                    }
                  >
                    <Route
                      index
                      element={<PortalDashboardOverview roleMode="officer" />}
                    />
                    <Route
                      path="citizens"
                      element={
                        <PortalCitizensPage
                          roleLabel="Officer"
                          canAdd={false}
                        />
                      }
                    />
                    <Route
                      path="applications"
                      element={<PortalApplicationsPage roleLabel="Officer" />}
                    />
                    <Route
                      path="queue"
                      element={<PortalApplicationsPage roleLabel="Officer" />}
                    />
                    <Route
                      path="schemes"
                      element={
                        <PortalSchemesPage
                          roleLabel="Officer"
                          canCreate={true}
                          canManage={false}
                        />
                      }
                    />
                    <Route
                      path="verification"
                      element={<PortalVerificationHub roleLabel="Officer" />}
                    />
                    <Route
                      path="kyc"
                      element={<PortalVerificationHub roleLabel="Officer" />}
                    />
                    <Route
                      path="data-transfer"
                      element={<PortalDataTransferPage roleLabel="Officer" />}
                    />
                    <Route
                      path="transfers"
                      element={<PortalDataTransferPage roleLabel="Officer" />}
                    />
                    <Route
                      path="reports"
                      element={<PortalReportsPage roleLabel="Officer" />}
                    />
                    <Route
                      path="users"
                      element={<PortalUsersPage roleLabel="Officer" />}
                    />
                    <Route
                      path="audit"
                      element={<PortalAuditLogsPage roleLabel="Officer" />}
                    />
                    <Route
                      path="notifications"
                      element={
                        <PortalNotificationsPage
                          roleLabel="Officer"
                          canCreate={true}
                        />
                      }
                    />
                    <Route
                      path="profile"
                      element={<PortalProfilePage roleLabel="Officer" />}
                    />
                    <Route
                      path="settings"
                      element={<PortalSettingsPage roleLabel="Officer" />}
                    />
                    <Route path="grievances" element={<OfficerGrievances />} />
                  </Route>

                  {/* Dedicated Root Admin Control Plane (Admin Role Only) */}
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute
                        allowedRoles={["admin"]}
                        requiredRole="admin"
                      >
                        <AdminShell />
                      </ProtectedRoute>
                    }
                  >
                    <Route
                      index
                      element={<PortalDashboardOverview roleMode="admin" />}
                    />
                    <Route
                      path="applications"
                      element={<PortalApplicationsPage roleLabel="Admin" />}
                    />
                    <Route
                      path="citizens"
                      element={
                        <PortalCitizensPage roleLabel="Admin" canAdd={true} />
                      }
                    />
                    <Route
                      path="schemes"
                      element={
                        <PortalSchemesPage roleLabel="Admin" readOnly={false} />
                      }
                    />
                    <Route
                      path="verification"
                      element={<PortalVerificationHub roleLabel="Admin" />}
                    />
                    <Route
                      path="data-transfer"
                      element={<PortalDataTransferPage roleLabel="Admin" />}
                    />
                    <Route
                      path="departments"
                      element={<PortalDataTransferPage roleLabel="Admin" />}
                    />
                    <Route
                      path="reports"
                      element={<PortalReportsPage roleLabel="Admin" />}
                    />
                    <Route path="users" element={<PortalUsersPage />} />
                    <Route
                      path="notifications"
                      element={
                        <PortalNotificationsPage
                          roleLabel="Admin"
                          canCreate={true}
                        />
                      }
                    />
                    <Route path="audit" element={<PortalAuditLogsPage />} />
                    <Route
                      path="profile"
                      element={<PortalProfilePage roleLabel="Admin" />}
                    />
                    <Route path="settings" element={<PortalSettingsPage />} />
                    <Route path="security" element={<PortalSettingsPage />} />
                  </Route>

                  <Route path="/" element={<MainLayout />}>
                    <Route index element={<Home />} />
                    <Route path="about" element={<About />} />
                    <Route path="schemes" element={<Schemes />} />
                    <Route
                      path="schemes/:schemeId"
                      element={<SchemeDetails />}
                    />
                    <Route path="services" element={<Services />} />
                    <Route path="faqs" element={<Faq />} />
                    <Route path="privacy-policy" element={<PrivacyPolicy />} />
                    <Route
                      path="terms-of-service"
                      element={<TermsOfService />}
                    />

                    <Route
                      path="dashboard"
                      element={
                        <ProtectedRoute
                          allowedRoles={["citizen"]}
                          requiredRole="citizen"
                        >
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
                      <Route
                        path="citizen-profile"
                        element={<CitizenProfile />}
                      />
                      <Route path="audit-log" element={<AuditLogs />} />
                      <Route path="benefits" element={<Benefits />} />
                      <Route path="data-transfer" element={<DataTransfer />} />
                      <Route path="notifications" element={<Notifications />} />
                      <Route path="schemes" element={<DashboardSchemes />} />
                      <Route path="ai-assistant" element={<AIAssistant />} />
                      <Route path="id-card" element={<VirtualIdCard />} />
                      <Route
                        path="apply/:schemeId"
                        element={<SchemeApplication />}
                      />
                      <Route path="faqs" element={<Faq />} />
                    </Route>

                    {/* Mock Sites Demo Routes */}
                    <Route
                      path="mock-b"
                      element={
                        <MockSite
                          siteName="Mock Site B"
                          collectionName="mock_site_b"
                        />
                      }
                    />
                    <Route
                      path="mock-c"
                      element={<MockSiteLookup siteName="Mock Site C" />}
                    />
                    <Route
                      path="mock-d"
                      element={<MockSiteSSO siteName="Mock Site D" />}
                    />
                  </Route>
                </Routes>
              </Suspense>
            </Router>
          </ErrorBoundary>
        </PortalOpsProvider>
      </AuthProvider>
    </FontProvider>
  );
}

export default App;
