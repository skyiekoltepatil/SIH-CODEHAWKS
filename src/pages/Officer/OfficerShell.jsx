import { useContext, useMemo } from "react";
import {
  LayoutDashboard,
  Users,
  FileText,
  Layers,
  ShieldCheck,
  ArrowLeftRight,
  BarChart3,
  UserCog,
  User,
  History,
  Bell,
  Settings,
  MessageSquareWarning,
} from "lucide-react";
import { AuthContext } from "../../context/AuthContext";
import { usePortalOps } from "../../context/PortalOpsContext";
import MinistryPortalShell from "../PortalModules/MinistryPortalShell";

/**
 * Isolated Verifying Officer Shell matching the 11-module Officer UI Design Sheet.
 * Contains Officer-scoped navigation and controls with strict role boundary (no Admin/Citizen toggle).
 */
export default function OfficerShell() {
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

  const openGrievancesCount = useMemo(
    () => ops.grievances.filter((g) => g.status !== "Resolved").length,
    [ops.grievances],
  );

  const navItems = useMemo(
    () => [
      { to: "/officer", label: "Dashboard", icon: LayoutDashboard, end: true },
      { to: "/officer/citizens", label: "Citizen Management", icon: Users },
      {
        to: "/officer/applications",
        label: "Applications",
        icon: FileText,
        badge: pendingAppsCount,
      },
      { to: "/officer/schemes", label: "Scheme Management", icon: Layers },
      {
        to: "/officer/verification",
        label: "Verification Hub",
        icon: ShieldCheck,
        badge: pendingDocsCount,
      },
      {
        to: "/officer/data-transfer",
        label: "Data Transfer",
        icon: ArrowLeftRight,
      },
      { to: "/officer/reports", label: "Reports & Analytics", icon: BarChart3 },
      { to: "/officer/users", label: "User & Role Management", icon: UserCog },
      { to: "/officer/audit", label: "Audit Logs", icon: History },
      {
        to: "/officer/notifications",
        label: "Notifications",
        icon: Bell,
        badge: ops.notifications.length,
      },
      { to: "/officer/profile", label: "My Profile", icon: User },
      { to: "/officer/settings", label: "Settings", icon: Settings },
    ],
    [pendingAppsCount, pendingDocsCount, ops.notifications.length],
  );

  const paletteItems = useMemo(
    () => [
      {
        id: "off-dash",
        label: "Officer Dashboard",
        hint: "Citizens, applications & verification metrics",
        category: "Overview",
        to: "/officer",
        icon: LayoutDashboard,
      },
      {
        id: "off-cit",
        label: "Citizen Management",
        hint: `${ops.citizens.length} senior citizens on record`,
        category: "Registry",
        to: "/officer/citizens",
        icon: Users,
      },
      {
        id: "off-apps",
        label: "Application Review",
        hint: `${pendingAppsCount} applications awaiting clearance`,
        category: "Clearance",
        to: "/officer/applications",
        icon: FileText,
      },
      {
        id: "off-sch",
        label: "Scheme Management",
        hint: `${ops.schemes.filter((s) => s.active).length} active welfare schemes`,
        category: "Schemes",
        to: "/officer/schemes",
        icon: Layers,
      },
      {
        id: "off-ver",
        label: "Verification Hub",
        hint: `Aadhaar eKYC, Document & Face verification`,
        category: "Trust",
        to: "/officer/verification",
        icon: ShieldCheck,
      },
      {
        id: "off-trf",
        label: "Data Transfer & Interoperability",
        hint: "DPDP consent exchange & linked departments",
        category: "Exchange",
        to: "/officer/data-transfer",
        icon: ArrowLeftRight,
      },
      {
        id: "off-rep",
        label: "Reports & Analytics",
        hint: "6-month trend, district heatmap & CSV report",
        category: "Analytics",
        to: "/officer/reports",
        icon: BarChart3,
      },
      {
        id: "off-usr",
        label: "User & Role Management",
        hint: "Manage department & verifying officers",
        category: "Team",
        to: "/officer/users",
        icon: UserCog,
      },
      {
        id: "off-aud",
        label: "Audit Logs",
        hint: `${ops.auditLogs.length} verified action logs`,
        category: "Compliance",
        to: "/officer/audit",
        icon: History,
      },
      {
        id: "off-not",
        label: "Notifications & Announcements",
        hint: "Send citizen, officer & department broadcasts",
        category: "Alerts",
        to: "/officer/notifications",
        icon: Bell,
      },
      {
        id: "off-grv",
        label: "Citizen Grievances Queue",
        hint: `${openGrievancesCount} open redressal cases`,
        category: "Redressal",
        to: "/officer/grievances",
        icon: MessageSquareWarning,
      },
      {
        id: "off-prof",
        label: "My Profile",
        hint: "Official details, access hierarchy, activity & security",
        category: "Account",
        to: "/officer/profile",
        icon: User,
      },
      {
        id: "off-set",
        label: "Settings & Integrations",
        hint: "Portal preferences, integrations & backup",
        category: "Configuration",
        to: "/officer/settings",
        icon: Settings,
      },
    ],
    [
      ops.citizens.length,
      pendingAppsCount,
      ops.schemes,
      ops.auditLogs.length,
      openGrievancesCount,
    ],
  );

  return (
    <MinistryPortalShell
      roleLabel="Officer"
      userDisplayName={user?.name || "Shri Rajeshwar Kulkarni"}
      userSubTitle="Verifying Officer · MeitY"
      homePath="/officer"
      navItems={navItems}
      paletteItems={paletteItems}
      bottomCard={null}
    />
  );
}
