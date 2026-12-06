import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cpu,
  Gamepad2,
  GraduationCap,
  HeartPulse,
  LogIn,
  LogOut,
  MapPin,
  Moon,
  Search,
  Shield,
  Sun,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { AkrmnaProvider, useAkrmna } from './context/AkrmnaContext.tsx';
import { AkrmnaLogo } from './components/AkrmnaLogo.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LanguageSelector } from './components/LanguageSelector.tsx';
import { FrontPageMap } from './components/FrontPageMap.tsx';
import { NetworkingSection } from './components/sections/NetworkingSection.tsx';
import { EducationSection } from './components/sections/EducationSection.tsx';
import { TechnologySection } from './components/sections/TechnologySection.tsx';
import { EntertainmentSection } from './components/sections/EntertainmentSection.tsx';
import { HealthcareSection } from './components/sections/HealthcareSection.tsx';
import { ProfileSection } from './components/sections/ProfileSection.tsx';
import { AdminSection } from './components/sections/AdminSection.tsx';
import type { SectionKey } from './types/akrmna.ts';
import { isUserAdmin } from './utils/akrmnaHelpers.ts';

const NAV_ITEMS: { key: SectionKey; label: string; short: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'map', label: 'Front Page Map', short: 'Map', icon: MapPin },
  { key: 'networking', label: '1. Networking · Limitless', short: 'Social', icon: Users },
  { key: 'education', label: '2. Education · Tree of Knowledge', short: 'Education', icon: GraduationCap },
  { key: 'technology', label: '3. Technology · Building', short: 'Tech', icon: Cpu },
  { key: 'entertainment', label: '4. Entertainment · Game of Life', short: 'Game', icon: Gamepad2 },
  { key: 'healthcare', label: '5. Healthcare · Care & Booking', short: 'Health', icon: HeartPulse },
  { key: 'profile', label: 'Profile & Alirada Store', short: 'Profile', icon: UserIcon },
  { key: 'admin', label: 'Admin Console', short: 'Admin', icon: Shield },
];

function AkrmnaShell() {
  const {
    state,
    authReady,
    theme,
    toggleTheme,
    activeSection,
    setActiveSection,
    setFocusedTarget,
    currentUser,
    loginWithGoogle,
    logout,
    authError,
    clearAuthError,
    globalSearchQuery,
    setGlobalSearchQuery,
    bannerMessage,
    setBannerMessage,
  } = useAkrmna();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavExpanded, setMobileNavExpanded] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [authPending, setAuthPending] = useState(false);

  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  useEffect(() => {
    if (!bannerMessage) return;
    const t = window.setTimeout(() => setBannerMessage(null), 5000);
    return () => window.clearTimeout(t);
  }, [bannerMessage, setBannerMessage]);

  const handleGoogleSignIn = async () => {
    setAuthPending(true);
    try {
      const ok = await loginWithGoogle();
      if (ok) {
        setLoginModalOpen(false);
      }
    } finally {
      setAuthPending(false);
    }
  };

  const userIsAdmin = isUserAdmin(currentUser, state.adminConfig);

  return (
    <div className="min-h-screen flex flex-col bg-[#ffffff] dark:bg-[#212121] text-[#111111] dark:text-[#f7f7f7] transition-colors duration-200">
      {/* Google Maps Demo Key Quota Banner (Only rendered when quota exceeded) */}
      {mapsQuotaExceeded && (
        <div className="akrmna-gold-surface border-b border-[#b58d3d]/40 px-4 py-2 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold akrmna-gold-text-accent hover:opacity-85"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Header */}
      <header className="h-16 px-3 sm:px-5 border-b border-[#b58d3d]/28 bg-white/90 dark:bg-[#212121]/92 backdrop-blur-md sticky top-0 z-40 flex items-center justify-between gap-3">
        {/* Left: Borderless Logo + Cinzel Bold Name + Slogan */}
        <button
          type="button"
          onClick={() => {
            setFocusedTarget(null);
            setActiveSection('map');
          }}
          className="flex items-center gap-2.5 shrink-0 text-left cursor-pointer group"
        >
          <AkrmnaLogo size={36} />
          <div className="leading-tight">
            <span className="font-cinzel text-lg sm:text-xl font-bold tracking-wide block text-[#111111] dark:text-[#f7f7f7] group-hover:text-[#b58d3d] transition-colors">
              Akrmna
            </span>
            <span className="text-[10px] sm:text-[11px] font-semibold tracking-wider text-[#9d772e] dark:text-[#caa355] block">
              Unbound Parameters
            </span>
          </div>
        </button>

        {/* Center: Global Search */}
        <div className="hidden md:flex items-center gap-2 flex-1 max-w-md akrmna-gold-surface px-3 py-1.5 rounded-xl">
          <Search className="w-4 h-4 text-[#b58d3d] shrink-0" />
          <input
            type="text"
            value={globalSearchQuery}
            onChange={(e) => setGlobalSearchQuery(e.target.value)}
            placeholder="Search map, requests, knowledge tree, engineering, quests..."
            className="w-full bg-transparent text-xs focus:outline-none akrmna-page-title placeholder:text-[#525252]/75 dark:placeholder:text-[#b8b8b8]/70"
          />
          {globalSearchQuery && (
            <button
              type="button"
              onClick={() => setGlobalSearchQuery('')}
              className="p-0.5 rounded hover:bg-[#b8923a]/20 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5 akrmna-gold-text-muted" />
            </button>
          )}
        </div>

        {/* Right: Language Selector + Theme Toggle + Login / Profile */}
        <div className="flex items-center gap-2 shrink-0">
          <LanguageSelector />

          <button
            type="button"
            onClick={toggleTheme}
            className="akrmna-gold-surface p-2 rounded-lg hover:brightness-97 cursor-pointer"
            title={theme === 'light' ? 'Switch to Dark Natural Gray Theme' : 'Switch to White Theme'}
            aria-label="Toggle platform theme"
          >
            {theme === 'light' ? (
              <Moon className="w-4 h-4 akrmna-gold-text-muted" />
            ) : (
              <Sun className="w-4 h-4 text-[#dcb865]" />
            )}
          </button>

          {currentUser ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setFocusedTarget({ section: 'profile', userId: currentUser.id });
                  setActiveSection('profile');
                }}
                className="akrmna-gold-btn px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span className="max-w-[110px] truncate">{currentUser.name}</span>
              </button>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={authPending}
                className="akrmna-gold-surface px-2.5 py-1.5 rounded-lg text-xs font-semibold hidden sm:inline-flex whitespace-nowrap shrink-0 cursor-pointer hover:brightness-97 disabled:opacity-60"
                title="Switch Google Account"
              >
                Switch
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                clearAuthError();
                setLoginModalOpen(true);
              }}
              className="akrmna-gold-btn px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{authReady ? 'Google Login' : 'Sign In'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Mobile Global Search Bar */}
      <div className="md:hidden px-3 py-2 border-b border-[#b58d3d]/20 bg-[#ffffff] dark:bg-[#212121]">
        <div className="akrmna-gold-surface flex items-center gap-2 px-3 py-1.5 rounded-xl">
          <Search className="w-3.5 h-3.5 text-[#b58d3d]" />
          <input
            type="text"
            value={globalSearchQuery}
            onChange={(e) => setGlobalSearchQuery(e.target.value)}
            placeholder="Search Akrmna globally..."
            className="w-full bg-transparent text-xs focus:outline-none akrmna-page-title"
          />
        </div>
      </div>

      {/* Transient Feedback Banner */}
      {bannerMessage && (
        <div className="akrmna-gold-container mx-auto mt-2 px-4 py-2 rounded-xl text-xs font-semibold shadow-md flex items-center gap-3 z-30">
          <span>{bannerMessage}</span>
          <button type="button" onClick={() => setBannerMessage(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Workspace: Desktop Collapsible Left Sidebar + Content Viewport */}
      <div className="flex-1 flex relative">
        {/* Desktop Collapsible Left Sidebar */}
        <aside
          className={`hidden md:flex flex-col border-r border-[#b58d3d]/25 bg-[#faf9f6] dark:bg-[#282828] text-[#111111] dark:text-[#f7f7f7] transition-all duration-200 shrink-0 ${
            sidebarCollapsed ? 'w-16' : 'w-64'
          }`}
        >
          <div className="p-3 flex items-center justify-between border-b border-[#b58d3d]/20">
            {!sidebarCollapsed && (
              <span className="font-cinzel text-xs font-bold tracking-wider text-[#9d772e] dark:text-[#caa355]">
                SECTIONS
              </span>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              className="p-1.5 rounded-lg hover:bg-[#b58d3d]/15 text-[#5b4c32] dark:text-[#caa355] ml-auto cursor-pointer transition-colors"
              title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
            >
              {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          <nav className="flex-1 p-2 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.key;
              if (item.key === 'admin' && !userIsAdmin && sidebarCollapsed) return null;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    if (item.key === 'profile' && currentUser) {
                      setFocusedTarget({ section: 'profile', userId: currentUser.id });
                    }
                    setActiveSection(item.key);
                  }}
                  title={item.label}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'akrmna-gold-btn'
                      : 'text-[#221d14] dark:text-[#eceae4] hover:bg-[#b58d3d]/12 dark:hover:bg-[#b58d3d]/18'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-white' : 'text-[#9d772e] dark:text-[#caa355]'
                    }`}
                  />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>

          {!sidebarCollapsed && currentUser && (
            <div className="m-2.5 p-3 rounded-xl akrmna-gold-surface text-[11px] space-y-1">
              <p className="font-bold akrmna-page-title truncate">{currentUser.name}</p>
              <p className="font-mono-tabular akrmna-gold-text-muted truncate">{currentUser.membershipNumber}</p>
              {!currentUser.aliradaUid?.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setFocusedTarget({ section: 'profile', userId: currentUser.id });
                    setActiveSection('profile');
                  }}
                  className="text-left text-amber-700 dark:text-amber-400 font-semibold hover:underline cursor-pointer block"
                >
                  Link Alirada UID →
                </button>
              )}
              <button
                type="button"
                onClick={() => void logout()}
                className="flex items-center gap-1 text-red-600 dark:text-red-400 font-semibold hover:underline pt-1 cursor-pointer"
              >
                <LogOut className="w-3 h-3" /> Sign Out
              </button>
            </div>
          )}
        </aside>

        {/* Active Section Viewport */}
        <main className="flex-1 min-w-0 pb-16 md:pb-0">
          {activeSection === 'map' && <FrontPageMap />}
          {activeSection === 'networking' && <NetworkingSection />}
          {activeSection === 'education' && <EducationSection />}
          {activeSection === 'technology' && <TechnologySection />}
          {activeSection === 'entertainment' && <EntertainmentSection />}
          {activeSection === 'healthcare' && <HealthcareSection />}
          {activeSection === 'profile' && <ProfileSection />}
          {activeSection === 'admin' && <AdminSection />}
        </main>
      </div>

      {/* Mobile Collapsible Bottom Navigation Bar (<= 15% viewport height when collapsed) */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 akrmna-gold-container border-t border-[#b58d3d]/40 shadow-2xl">
        {mobileNavExpanded && (
          <div className="p-3 grid grid-cols-2 gap-1.5 border-b border-[#b58d3d]/30 max-h-64 overflow-y-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setActiveSection(item.key);
                    setMobileNavExpanded(false);
                  }}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                    active ? 'akrmna-gold-btn' : 'akrmna-gold-secondary-btn'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="h-12 px-2 flex items-center justify-between gap-1">
          {NAV_ITEMS.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveSection(item.key)}
                className={`flex-1 flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-semibold cursor-pointer transition-colors ${
                  active ? 'akrmna-gold-btn' : 'akrmna-page-title hover:bg-[#b8923a]/15'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="truncate">{item.short}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileNavExpanded((e) => !e)}
            className="akrmna-gold-ink-btn px-2.5 py-1.5 rounded-lg text-[10px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer"
          >
            {mobileNavExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            <span>All</span>
          </button>
        </div>
      </div>

      {/* Google Sign-In Modal */}
      {loginModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="akrmna-gold-container w-full max-w-md rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-cinzel text-lg font-bold">Google Sign-In · Akrmna</h2>
              <button type="button" onClick={() => setLoginModalOpen(false)} className="p-1 rounded hover:bg-[#b58d3d]/20 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="akrmna-gold-subcard rounded-xl p-4 space-y-2 text-xs">
              <p className="font-semibold">
                Authenticate securely with your verified Google account to publish listings, join the Game of Life, earn certificates, and manage your Alirada Store.
              </p>
              <p className="akrmna-gold-text-muted">
                Primary Admin Console access is verified for <span className="font-mono-tabular font-semibold">{state.adminConfig.primaryAdminEmail}</span> and delegated admins.
              </p>
              <p className="akrmna-gold-text-muted">
                After signing in, obtain your Alirada Universal ID (UID) from Alirada and save it in your Profile to enable P2P and fee payments.
              </p>
            </div>

            {authError && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300 px-3.5 py-2.5 text-xs font-medium">
                {authError}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={authPending}
              className="w-full akrmna-gold-btn py-2.5 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-4 h-4" />
              <span>{authPending ? 'Connecting to Google...' : 'Continue with Google'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AkrmnaProvider>
        <AkrmnaShell />
      </AkrmnaProvider>
    </ErrorBoundary>
  );
}
