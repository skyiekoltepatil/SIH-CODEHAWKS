import { useContext, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  User,
  Building2,
  ShieldCheck,
  History,
  Lock,
  Pencil,
  CheckCircle2,
  BadgeCheck,
  FileText,
  Clock,
  AlertTriangle,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Laptop,
  Tablet,
  Monitor,
  KeyRound,
  Camera,
  Check,
  Shield,
  ArrowUpRight,
  X,
  CreditCard,
  Mail,
  Phone,
  CheckSquare,
  Link2,
  FileSearch,
  FileBarChart2,
} from 'lucide-react';
import { AuthContext } from '../../context/AuthContext';
import { usePortalOps } from '../../context/PortalOpsContext';
import { downloadFile } from '../../services/portalOpsStore';
import {
  RadarChart,
  RadarGrid,
  RadarAxis,
  RadarLabels,
  RadarArea,
  Legend,
  LegendItemComponent,
  LegendMarker,
  LegendLabel,
  LegendValue,
  LegendProgress,
  AreaChart,
  Area,
  Grid,
  XAxis,
  ChartTooltip,
} from '../../components/ui/charts';
import defaultUserAvatar from '../../assets/user.jpg';

const PROFILE_TABS = [
  { id: 'overview', label: 'Overview', icon: User },
  { id: 'official', label: 'Official Details', icon: Building2 },
  { id: 'access', label: 'Access & Roles', icon: ShieldCheck },
  { id: 'activity', label: 'Activity Logs', icon: History },
  { id: 'security', label: 'Security', icon: Lock },
];

const VERIFICATION_TREND = [
  { label: '21 Nov', verified: 42 },
  { label: '22 Nov', verified: 56 },
  { label: '23 Nov', verified: 48 },
  { label: '24 Nov', verified: 78 },
  { label: '25 Nov', verified: 94 },
  { label: '26 Nov', verified: 128 },
  { label: '27 Nov', verified: 92 },
];

const VERIFICATION_RADAR_METRICS = [
  { key: 'volume', label: 'Volume' },
  { key: 'sla', label: 'SLA' },
  { key: 'kyc', label: 'e-KYC' },
  { key: 'auth', label: 'Integrity' },
  { key: 'accuracy', label: 'Accuracy' },
];

const SEEDED_ACTIVITY = [
  { id: 'ACT-1', time: '27 Nov 2026, 10:24 AM', action: 'Verified Application', module: 'Verification Hub', ref: 'APP-2026-9921', status: 'Success' },
  { id: 'ACT-2', time: '27 Nov 2026, 09:58 AM', action: 'Viewed Documents', module: 'Applications', ref: 'APP-2026-9918', status: 'Info' },
  { id: 'ACT-3', time: '26 Nov 2026, 05:41 PM', action: 'Approved Application', module: 'Verification Hub', ref: 'APP-2026-9904', status: 'Success' },
  { id: 'ACT-4', time: '26 Nov 2026, 03:12 PM', action: 'Checked Eligibility', module: 'Scheme Management', ref: 'SCH-ELG-4832', status: 'Success' },
  { id: 'ACT-5', time: '25 Nov 2026, 11:07 AM', action: 'Logged In', module: 'System', ref: '—', status: 'Info' },
];

const INITIAL_DEVICES = [
  { id: 'dev-1', name: 'MacBook Pro (macOS)', location: 'Pune, India', timestamp: '27 Nov 2026, 10:24 AM', current: true, icon: 'laptop' },
  { id: 'dev-2', name: 'Windows PC', location: 'Pune, India', timestamp: '26 Nov 2026, 08:12 PM', current: false, icon: 'desktop' },
  { id: 'dev-3', name: 'iPad Pro', location: 'Mumbai, India', timestamp: '24 Nov 2026, 11:03 AM', current: false, icon: 'tablet' },
];


export default function PortalProfilePage() {
  return <div className="p-6" />;
}
