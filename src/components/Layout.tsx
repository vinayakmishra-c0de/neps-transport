import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  Bus,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  Users,
  X,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAdminAuth } from '../context/AdminAuthContext';
import { AppPage, SearchResultItem } from '../utils/types';
import { formatPhoneIN } from '../utils/formatters';
import { SmartSearchModal } from './SmartSearchModal';
import { VehiclePlate } from './VehiclePlate';

const ADMIN_AVATAR_URL = '/src/assets/images/avatar_school_admin_1797942024273.jpg';

const NAV_ITEMS: Array<{ id: AppPage; label: string; icon: React.ReactNode }> = [
  { id: 'dashboard', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
  { id: 'transport', label: 'Transport', icon: <Bus className="w-4 h-4 shrink-0" /> },
  { id: 'teachers', label: 'Teachers', icon: <GraduationCap className="w-4 h-4 shrink-0" /> },
  { id: 'staff', label: 'Staff & Payroll', icon: <Users className="w-4 h-4 shrink-0" /> },
  { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4 shrink-0" /> },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    activePage,
    setActivePage,
    school,
    vehicles,
    students,
    staff,
    teacherRoutines,
    cloudLoading,
    cloudError,
    user,
    toast,
    dismissToast,
  } = useApp();
  const { email: adminEmail, logout } = useAdminAuth();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [selectedResult, setSelectedResult] = useState<SearchResultItem | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const searchRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      }
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const groupedResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { vehicles: [] as SearchResultItem[], students: [] as SearchResultItem[], staff: [] as SearchResultItem[] };

    const vehicleMatches: SearchResultItem[] = [];
    for (const v of vehicles) {
      if (v.vehicleNumber.toLowerCase().includes(q) || v.type.toLowerCase().includes(q)) {
        vehicleMatches.push({
          type: 'vehicle',
          id: v.id,
          title: v.vehicleNumber,
          subtitle: `${v.type} · Capacity ${v.capacity}`,
          meta: v.status,
        });
      }
    }

    const staffMatches: SearchResultItem[] = [];
    for (const s of staff) {
      const routine =
        s.role === 'Teacher' ? teacherRoutines.find((r) => r.staffId === s.id) : undefined;
      const matchesRoutine =
        !!routine &&
        (routine.classTeacherOf.toLowerCase().includes(q) ||
          routine.subjects.toLowerCase().includes(q));
      if (
        s.name.toLowerCase().includes(q) ||
        s.phone.includes(q) ||
        s.role.toLowerCase().includes(q) ||
        matchesRoutine
      ) {
        const extra = routine?.classTeacherOf
          ? `Class ${routine.classTeacherOf}`
          : routine?.subjects || '';
        staffMatches.push({
          type: 'staff',
          id: s.id,
          title: s.name,
          subtitle: `${s.role}${extra ? ` · ${extra}` : ''} · ${formatPhoneIN(s.phone)}`,
          meta: s.status,
        });
      }
    }

    const studentMatches: SearchResultItem[] = [];
    for (const st of students) {
      if (
        st.name.toLowerCase().includes(q) ||
        st.fatherName.toLowerCase().includes(q) ||
        st.phone.includes(q) ||
        st.stopName.toLowerCase().includes(q)
      ) {
        studentMatches.push({
          type: 'student',
          id: st.id,
          title: st.name,
          subtitle: `Father: ${st.fatherName} · ${formatPhoneIN(st.phone)}`,
          meta: `Fee ${st.feeStatus}`,
        });
      }
    }

    return {
      vehicles: vehicleMatches.slice(0, 5),
      students: studentMatches.slice(0, 6),
      staff: staffMatches.slice(0, 5),
    };
  }, [searchQuery, vehicles, staff, students, teacherRoutines]);

  const totalMatches =
    groupedResults.vehicles.length +
    groupedResults.students.length +
    groupedResults.staff.length;

  const handleNav = (page: AppPage) => {
    setActivePage(page);
    setMobileOpen(false);
  };

  const renderGroup = (
    label: string,
    icon: React.ReactNode,
    items: SearchResultItem[]
  ) => {
    if (items.length === 0) return null;
    return (
      <div>
        <div className="px-4 py-1.5 bg-[#F8F9FA] border-y border-zinc-200/80 flex items-center gap-1.5 text-[11px] font-semibold text-[#18181B] uppercase tracking-wider">
          {icon}
          <span>{label}</span>
          <span className="ml-auto font-mono text-zinc-500">{items.length}</span>
        </div>
        <ul className="divide-y divide-zinc-100">
          {items.map((res) => (
            <li key={`${res.type}_${res.id}`}>
              <button
                type="button"
                onClick={() => {
                  setSelectedResult(res);
                  setSearchFocused(false);
                }}
                className="w-full px-4 py-2.5 text-left hover:bg-[#FEFCE8] flex items-center justify-between gap-3 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  {res.type === 'vehicle' ? (
                    <VehiclePlate number={res.title} size="sm" />
                  ) : (
                    <div className="text-sm font-medium text-[#18181B] truncate">
                      {res.title}
                    </div>
                  )}
                  <div className="text-xs text-zinc-500 truncate mt-1">
                    {res.subtitle}
                  </div>
                </div>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                    res.meta === 'Fee Pending'
                      ? 'bg-red-50 text-[#DC2626] border border-red-200'
                      : res.meta === 'Fee Paid'
                        ? 'bg-green-50 text-[#16A34A] border border-green-200'
                        : res.meta === 'Archived'
                          ? 'bg-zinc-100 text-zinc-600'
                          : 'bg-zinc-100 text-[#18181B]'
                  }`}
                >
                  {res.meta}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#F8F9FA] text-[#18181B]">
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#18181B]/60 lg:hidden no-print"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Left Sidebar (Asphalt Charcoal #18181B) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col bg-[#18181B] text-zinc-100 border-r border-[#27272A] transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 no-print ${
          mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full'
        } ${collapsed ? 'lg:w-[74px]' : 'lg:w-64'}`}
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-[#27272A] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#FDEE00] border border-[#18181B] flex items-center justify-center shrink-0">
              <Bus className="w-5 h-5 text-[#18181B]" strokeWidth={2.25} />
            </div>
            {(!collapsed || mobileOpen) && (
              <span
                className="font-bold text-[17px] tracking-tight text-white truncate whitespace-nowrap"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                CampusFleet
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="p-1.5 text-zinc-400 hover:text-white lg:hidden cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                title={collapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#FDEE00] text-[#18181B] font-semibold hover:bg-[#E5D700]'
                    : 'text-zinc-300 font-medium hover:bg-[#27272A] hover:text-white'
                } ${collapsed && !mobileOpen ? 'justify-center' : ''}`}
              >
                {item.icon}
                {(!collapsed || mobileOpen) && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#27272A] shrink-0 space-y-2">
          {(!collapsed || mobileOpen) && (
            <button
              type="button"
              onClick={() => handleNav('settings')}
              className="w-full text-left px-3 py-2.5 rounded-lg bg-[#27272A] hover:bg-zinc-700/80 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                {user?.photoURL && !avatarFailed ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Administrator'}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#FDEE00]/60"
                  />
                ) : !avatarFailed ? (
                  <img
                    src={ADMIN_AVATAR_URL}
                    alt="School administrator"
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#FDEE00]/60"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#FDEE00] text-[#18181B] text-xs font-bold flex items-center justify-center shrink-0">
                    {(user?.displayName || 'A').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">
                    {adminEmail || user?.displayName || 'NEPS Admin'}
                  </div>
                  <div className="text-[11px] text-zinc-400 truncate">
                    {cloudLoading ? 'Syncing...' : cloudError ? 'Sync error' : 'Firestore Live'}
                  </div>
                </div>
              </div>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              void logout();
            }}
            title={collapsed ? 'Log Out' : undefined}
            className={`w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-red-300 hover:text-white hover:bg-red-600/80 rounded-lg transition-colors cursor-pointer ${
              collapsed && !mobileOpen ? 'justify-center' : ''
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {(!collapsed || mobileOpen) && <span>Log Out</span>}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:flex w-full items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-zinc-400 hover:text-[#FDEE00] hover:bg-[#27272A] rounded-lg transition-colors cursor-pointer"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <>
                <ChevronLeft className="w-4 h-4" />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Top Bar with Global Smart Search + Ctrl+K Badge */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-zinc-200 px-4 lg:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0 flex-1 max-w-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="p-2 rounded-lg text-[#18181B] hover:bg-zinc-100 lg:hidden cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div ref={searchRef} className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchFocused(true);
                }}
                placeholder="Search vehicle plate, driver, student, father's name, or phone..."
                className="w-full h-10 pl-9 pr-20 text-sm bg-[#F8F9FA] border border-zinc-300 rounded-lg text-[#18181B] placeholder:text-zinc-400 focus:outline-none focus:bg-white focus:border-[#18181B] focus:ring-2 focus:ring-[#FDEE00]/70 transition-colors"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-zinc-400 hover:text-[#18181B] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-[#18181B] bg-white border border-zinc-300 rounded absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none">
                  Ctrl + K
                </kbd>
              )}

              {searchFocused && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 mt-1.5 bg-white border border-zinc-200 rounded-xl shadow-xl overflow-hidden z-50">
                  {totalMatches === 0 ? (
                    <div className="px-4 py-6 text-sm text-zinc-500 text-center">
                      No matching vehicle, student, or staff found for “{searchQuery}”.
                    </div>
                  ) : (
                    <div className="max-h-96 overflow-y-auto table-scroll">
                      {renderGroup('Vehicles', <Bus className="w-3.5 h-3.5 text-[#18181B]" />, groupedResults.vehicles)}
                      {renderGroup('Students', <GraduationCap className="w-3.5 h-3.5 text-[#18181B]" />, groupedResults.students)}
                      {renderGroup('Staff', <Users className="w-3.5 h-3.5 text-[#18181B]" />, groupedResults.staff)}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            <div className="text-right min-w-0">
              <div
                className="text-xs font-bold text-[#18181B] truncate max-w-[230px]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {school.name || 'NEPS Admin'}
              </div>
              <div className="text-[11px] text-zinc-500 tabular-nums">
                {school.academicYear ? `Session ${school.academicYear}` : 'Cloud Workspace'}
              </div>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        {/* Footer */}
        <footer className="border-t border-zinc-200 bg-white px-4 lg:px-6 py-3.5 text-center text-xs text-zinc-500 no-print">
          Built by Vinayak Mishra ( IIT Madras ) |{' '}
          <a
            href="tel:+919508355456"
            className="font-mono font-semibold text-[#18181B] hover:underline whitespace-nowrap tabular-nums"
          >
            +91 9508355456
          </a>
        </footer>
      </div>

      {/* Global Search Quick-View Modal */}
      <SmartSearchModal item={selectedResult} onClose={() => setSelectedResult(null)} />

      {/* Crisp Corner Toast Notifications */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-xl text-sm font-medium max-w-sm toast-enter no-print ${
            toast.tone === 'error'
              ? 'bg-[#DC2626] border-red-700 text-white'
              : toast.tone === 'info'
                ? 'bg-[#18181B] border-[#27272A] text-white'
                : 'bg-[#18181B] border-[#FDEE00] text-white'
          }`}
          role="status"
          aria-live="polite"
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="w-4 h-4 text-white shrink-0" />
          ) : toast.tone === 'info' ? (
            <Info className="w-4 h-4 text-[#FDEE00] shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
          )}
          <span className="flex-1 leading-snug">{typeof toast.text === 'string' ? toast.text : String(toast.text ?? '')}</span>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
