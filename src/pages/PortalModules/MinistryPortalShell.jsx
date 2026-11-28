import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import {
  Bell,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Search,
  ArrowRight,
  Command,
} from 'lucide-react';
import { AuthContext } from '../../context/AuthContext';
import { usePortalOps } from '../../context/PortalOpsContext';
import TopBar from '../../components/TopBar';
import praamanIcon from '../../assets/Praamanprotallogo.svg';
import logoTextLight from '../../assets/logo-text-light.png';
import logoTextDark from '../../assets/logo-text-dark.png';
import defaultUserAvatar from '../../assets/user.jpg';

function PortalSidebar({ navItems, bottomCard, onNav }) {
  return (
    <div className="flex h-full flex-col justify-between px-3 py-4">
      <nav className="space-y-1 overflow-y-auto" aria-label="Portal sidebar navigation">
        {navItems.map((item) => {
          const NavIcon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onNav}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13.5px] font-semibold transition-all ${
                  isActive
                    ? 'bg-[#0b2247] text-white shadow-xs dark:bg-blue-600'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <NavIcon
                    className={`h-4.5 w-4.5 shrink-0 ${
                      isActive
                        ? 'text-white'
                        : 'text-slate-400 group-hover:text-slate-700 dark:group-hover:text-white'
                    }`}
                    strokeWidth={1.85}
                  />
                  <span className="truncate">{item.label}</span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <span
                      className={`ml-auto whitespace-nowrap shrink-0 rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom Operational Status Card (optional per portal design) */}
      {bottomCard && (
        <div className="mt-4 rounded-2xl border border-emerald-200/80 bg-[#0b2247] p-4 text-white shadow-sm dark:border-white/15 dark:bg-[#0f172a]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
              <ShieldCheck className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold text-white">{bottomCard.title}</p>
              <p className="truncate text-[11.5px] text-emerald-300">{bottomCard.subtitle}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MinistryPortalShell() {
  return <div className="p-6" />;
}
