import { useContext, useMemo } from "react";
import {
  LayoutDashboard,
  FileText,
  Users,
  Layers,
  ShieldCheck,
  ArrowLeftRight,
  BarChart3,
  UserCog,
  User,
  Bell,
  History,
  Settings,
} from "lucide-react";
import { AuthContext } from "../../context/AuthContext";
import { usePortalOps } from "../../context/PortalOpsContext";
import MinistryPortalShell from "../PortalModules/MinistryPortalShell";

/**
 * Isolated Administrator Shell using the light-first Ministry Portal Architecture.
 * Contains Admin-only navigation modules with strict role boundary (no role switcher).
 */
export default function AdminShell() {
  const { user } = useContext(AuthContext);
  const { ops } = usePortalOps();

  const pendingAppsCount = useMemo(
    () =>
      ops.applications.filter(
        (a) =>
          a.status === "Pending" ||
          a.status === "In Review" ||
          a.status === "Escalated",
      ).length,
    [ops.applications],
  );

  const pendingDocsCount = useMemo(
    () => ops.kycDocuments.filter((d) => d.status !== "Verified").length,
    [ops.kycDocuments],
  );

  const navItems = useMemo(
    () => [
      {
        to: "/admin",
        label: "Admin Dashboard",
        icon: LayoutDashboard,
        end: true,
      },
      {
        to: "/admin/applications",
        label: "Applications",
        icon: FileText,
        badge: pendingAppsCount,
      },
      { to: "/admin/citizens", label: "Citizens", icon: Users },
      { to: "/admin/schemes", label: "Schemes & Services", icon: Layers },
      {
        to: "/admin/verification",
        label: "Verification",
        icon: ShieldCheck,
        badge: pendingDocsCount,
      },
      {
        to: "/admin/data-transfer",
        label: "Data Transfer",
        icon: ArrowLeftRight,
      },
      { to: "/admin/reports", label: "Reports & Analytics", icon: BarChart3 },
      { to: "/admin/users", label: "Users & Roles", icon: UserCog },
      {
        to: "/admin/notifications",
        label: "Notifications",
        icon: Bell,
        badge: ops.notifications.length,
      },
      { to: "/admin/audit", label: "Audit Logs", icon: History },
      { to: "/admin/profile", label: "My Profile", icon: User },
      { to: "/admin/settings", label: "System Settings", icon: Settings },
    ],
    [pendingAppsCount, pendingDocsCount, ops.notifications.length],
  );

  const paletteItems = useMemo(
    () => [
      {
        id: "adm-dash",
        label: "Admin Dashboard",
        hint: "KPI overview, trends, and scheme utilization",
        category: "Overview",
        to: "/admin",
        icon: LayoutDashboard,
      },
      {
        id: "adm-apps",
        label: "Application Review & Details",
        hint: `${pendingAppsCount} active applications awaiting clearance`,
        category: "Operations",
        to: "/admin/applications",
        icon: FileText,
      },
      {
        id: "adm-cit",
        label: "Citizen Directory & Registry",
        hint: `${ops.citizens.length} senior citizens enrolled`,
        category: "Registry",
        to: "/admin/citizens",
        icon: Users,
      },
      {
        id: "adm-sch",
        label: "Schemes & Services",
        hint: `${ops.schemes.filter((s) => s.active).length} active welfare schemes`,
        category: "Programs",
        to: "/admin/schemes",
        icon: Layers,
      },
      {
        id: "adm-ver",
        label: "Verification Hub",
        hint: "Aadhaar e-KYC, Jeevan Pramaan & Document checks",
        category: "Trust",
        to: "/admin/verification",
        icon: ShieldCheck,
      },
      {
        id: "adm-trf",
        label: "Data Transfer & Interoperability",
        hint: "DPDP consent exchange & linked ministries",
        category: "Exchange",
        to: "/admin/data-transfer",
        icon: ArrowLeftRight,
      },
      {
        id: "adm-rep",
        label: "Reports & Analytics",
        hint: "Scheme impact, district heatmap & CSV export",
        category: "Analytics",
        to: "/admin/reports",
        icon: BarChart3,
      },
      {
        id: "adm-usr",
        label: "Users & Roles",
        hint: "Manage admin, officer & department permissions",
        category: "RBAC",
        to: "/admin/users",
        icon: UserCog,
      },
      {
        id: "adm-not",
        label: "Notifications & Broadcasts",
        hint: "Send system updates and maintenance notices",
        category: "Alerts",
        to: "/admin/notifications",
        icon: Bell,
      },
      {
        id: "adm-aud",
        label: "Audit Logs",
        hint: `${ops.auditLogs.length} SHA-256 tamper-evident ledger entries`,
        category: "Compliance",
        to: "/admin/audit",
        icon: History,
      },
      {
        id: "adm-prof",
        label: "My Profile",
        hint: "Official details, access hierarchy, activity & security",
        category: "Account",
        to: "/admin/profile",
        icon: User,
      },
      {
        id: "adm-set",
        label: "System Settings & Integrations",
        hint: "General portal config, security & backup",
        category: "Configuration",
        to: "/admin/settings",
        icon: Settings,
      },
    ],
    [pendingAppsCount, ops.citizens.length, ops.schemes, ops.auditLogs.length],
  );

  return (
    <MinistryPortalShell
      roleLabel="Admin"
      userDisplayName={user?.name || "Bhushan Kolte"}
      userSubTitle="System Administrator"
      homePath="/admin"
      navItems={navItems}
      paletteItems={paletteItems}
      bottomCard={{
        title: "System Health",
        subtitle: "All services operational",
      }}
    />
  );
}
