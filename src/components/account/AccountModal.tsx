import { Bookmark, CheckCircle2, Lock, LogOut, Save, ShieldCheck, User, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { PageRoute } from '../../types/news';
import { STAFF_ROLE_META } from '../../utils/dateAndFormat';
import { GoogleGIcon } from './GoogleGIcon';

export function AccountModal({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (route: PageRoute, param?: string) => void;
}) {
  const {
    reader,
    isAdmin,
    staffSession,
    staffAuthLoading,
    loginStaff,
    logoutStaff,
    authLoading,
    signInWithGoogle,
    updateReader,
    logoutReader,
    savedIds,
    articles,
  } = useApp();

  const [tab, setTab] = useState<'profile' | 'bookmarks'>('profile');
  const [authMode, setAuthMode] = useState<'reader' | 'staff'>('reader');
  const [staffUserInput, setStaffUserInput] = useState('');
  const [staffPassInput, setStaffPassInput] = useState('');
  const [staffError, setStaffError] = useState<string | null>(null);
  const [name, setName] = useState(reader?.displayName || '');
  const [phone, setPhone] = useState(reader?.phone || '');
  const [location, setLocation] = useState(reader?.location || '');
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setName(reader?.displayName || '');
    setPhone(reader?.phone || '');
    setLocation(reader?.location || '');
  }, [reader]);

  if (!open) return null;

  const bookmarkedArticles = articles.filter((a) => savedIds.includes(a.id));

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !reader) return;
    await updateReader({
      displayName: name.trim(),
      phone: phone.trim(),
      location: location.trim(),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleStaffLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffError(null);
    if (!staffUserInput.trim() || !staffPassInput) {
      setStaffError('Username and password are required');
      return;
    }
    const res = await loginStaff(staffUserInput.trim(), staffPassInput);
    if (!res.ok) {
      setStaffError(res.error || 'Invalid credentials');
      return;
    }
    setStaffPassInput('');
    setStaffUserInput('');
    onNavigate('admin');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-rose-800" />
            <h3 className="font-serif font-bold text-lg text-stone-900 dark:text-stone-100">
              {isAdmin
                ? 'Profile & Admin Access'
                : staffSession
                ? 'Staff Reporter Workspace'
                : reader
                ? 'Reader Account'
                : 'Sign In to ALAMIVO'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {staffSession && !isAdmin && (
            <div className="p-3.5 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xs flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="font-bold text-sm text-stone-900 dark:text-stone-100 truncate">
                    {staffSession.name}
                  </p>
                  <span className="px-1.5 py-0.5 rounded bg-rose-900 text-white text-[10px] font-bold">
                    {STAFF_ROLE_META[staffSession.role]?.label || staffSession.role}
                  </span>
                </div>
                <p className="text-xs text-stone-500 dark:text-stone-400 font-mono">
                  @{staffSession.username}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('admin');
                    onClose();
                  }}
                  className="px-3 py-1.5 bg-rose-900 hover:bg-rose-800 text-white text-xs font-bold rounded flex items-center gap-1 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                  <span>Open Workspace</span>
                </button>
                <button
                  type="button"
                  onClick={logoutStaff}
                  className="px-2.5 py-1.5 bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-xs font-bold rounded cursor-pointer"
                >
                  Sign Out
                </button>
              </div>
            </div>
          )}

          {!reader ? (
            <div className="py-2 space-y-4">
              <div className="flex border-b border-stone-200 dark:border-stone-800 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('reader');
                    setStaffError(null);
                  }}
                  className={`flex-1 py-2 border-b-2 cursor-pointer ${
                    authMode === 'reader'
                      ? 'border-rose-800 text-rose-800 dark:text-rose-400'
                      : 'border-transparent text-stone-500'
                  }`}
                >
                  Reader / Google Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('staff');
                    setStaffError(null);
                  }}
                  className={`flex-1 py-2 border-b-2 cursor-pointer flex items-center justify-center gap-1.5 ${
                    authMode === 'staff'
                      ? 'border-rose-800 text-rose-800 dark:text-rose-400'
                      : 'border-transparent text-stone-500'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Reporter / Staff Login</span>
                </button>
              </div>

              {authMode === 'reader' ? (
                <div className="space-y-4 pt-1">
                  <div className="text-center space-y-2">
                    <h4 className="font-serif font-bold text-xl text-stone-900 dark:text-stone-100">
                      Welcome to ALAMIVO
                    </h4>
                    <p className="text-xs text-stone-600 dark:text-stone-400 max-w-sm mx-auto leading-relaxed">
                      Sign in with your Google account to sync your bookmarks, profile details, and
                      personalized reading experience across devices.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={() => {
                      void signInWithGoogle();
                    }}
                    className="w-full py-3 px-4 bg-white dark:bg-stone-800 hover:bg-stone-50 dark:hover:bg-stone-700 text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-stone-700 rounded font-semibold text-sm flex items-center justify-center gap-2.5 shadow-xs transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <GoogleGIcon />
                    <span>{authLoading ? 'Signing in...' : 'Sign in with Google'}</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleStaffLoginSubmit} className="space-y-3 text-xs pt-1">
                  <p className="text-stone-600 dark:text-stone-400 leading-relaxed">
                    Sign in with the username and password assigned by the ALAMIVO Administrator.
                    You will only see modules permitted for your newsroom role.
                  </p>
                  {staffError && (
                    <div className="p-2.5 rounded bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 font-semibold">
                      {staffError}
                    </div>
                  )}
                  <div>
                    <label className="font-bold block mb-1">Username *</label>
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      value={staffUserInput}
                      onChange={(e) => setStaffUserInput(e.target.value)}
                      placeholder="reporter.username"
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-bold block mb-1">Password *</label>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={staffPassInput}
                      onChange={(e) => setStaffPassInput(e.target.value)}
                      placeholder="Enter staff password"
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={staffAuthLoading}
                    className="w-full py-2.5 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <ShieldCheck className="w-4 h-4 text-amber-300" />
                    <span>{staffAuthLoading ? 'Verifying...' : 'Sign In to Newsroom Desk'}</span>
                  </button>
                </form>
              )}

              {bookmarkedArticles.length > 0 && (
                <div className="pt-3 border-t border-stone-200 dark:border-stone-800 space-y-2">
                  <p className="text-xs font-bold text-stone-700 dark:text-stone-300 flex items-center gap-1.5">
                    <Bookmark className="w-3.5 h-3.5 text-rose-800" />
                    <span>Saved Stories ({bookmarkedArticles.length})</span>
                  </p>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {bookmarkedArticles.map((art) => (
                      <button
                        key={art.id}
                        type="button"
                        onClick={() => {
                          onNavigate('article', art.slug);
                          onClose();
                        }}
                        className="w-full text-left p-2 rounded border border-stone-200 dark:border-stone-800 hover:border-rose-700 transition-colors cursor-pointer"
                      >
                        <p className="text-xs font-serif font-bold text-stone-900 dark:text-stone-100 leading-snug wrap-break-word">
                          {art.title}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="p-3.5 bg-stone-50 dark:bg-stone-800/70 border border-stone-200 dark:border-stone-700 rounded-xs flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {reader.photoURL ? (
                    <img
                      src={reader.photoURL}
                      alt={reader.displayName}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover border border-stone-300 dark:border-stone-600 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-rose-900 text-white flex items-center justify-center font-bold shrink-0">
                      {reader.displayName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="font-bold text-sm text-stone-900 dark:text-stone-100 truncate">
                        {reader.displayName}
                      </p>
                      {isAdmin && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold shrink-0">
                          <ShieldCheck className="w-3 h-3" />
                          Admin
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                      {reader.email}
                    </p>
                  </div>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('admin');
                      onClose();
                    }}
                    className="px-3 py-2 bg-rose-900 hover:bg-rose-800 text-white text-xs font-bold rounded flex items-center gap-1.5 shrink-0 shadow-xs transition-colors cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                    <span>Admin Login</span>
                  </button>
                )}
              </div>

              <div className="flex border-b border-stone-200 dark:border-stone-800 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setTab('profile')}
                  className={`px-4 py-2 border-b-2 cursor-pointer ${
                    tab === 'profile'
                      ? 'border-rose-800 text-rose-800 dark:text-rose-400'
                      : 'border-transparent text-stone-500'
                  }`}
                >
                  Profile Info
                </button>
                <button
                  type="button"
                  onClick={() => setTab('bookmarks')}
                  className={`px-4 py-2 border-b-2 flex items-center gap-1.5 cursor-pointer ${
                    tab === 'bookmarks'
                      ? 'border-rose-800 text-rose-800 dark:text-rose-400'
                      : 'border-transparent text-stone-500'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Saved Stories ({bookmarkedArticles.length})</span>
                </button>
              </div>

              {tab === 'profile' ? (
                <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
                  {savedNotice && (
                    <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 rounded flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Your profile has been saved.</span>
                    </div>
                  )}
                  <div>
                    <label className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
                      Display Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
                        Phone
                      </label>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+1..."
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-stone-700 dark:text-stone-300 block mb-1">
                        City
                      </label>
                      <input
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="New York, US"
                        className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="submit"
                      className="flex-1 py-2.5 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void logoutReader();
                        onClose();
                      }}
                      className="px-3 py-2.5 bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300 rounded font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {bookmarkedArticles.length === 0 ? (
                    <p className="text-xs text-stone-500 text-center py-6">
                      You have not bookmarked any articles yet.
                    </p>
                  ) : (
                    bookmarkedArticles.map((art) => (
                      <button
                        key={art.id}
                        type="button"
                        onClick={() => {
                          onNavigate('article', art.slug);
                          onClose();
                        }}
                        className="w-full text-left p-2.5 rounded border border-stone-200 dark:border-stone-800 hover:border-rose-700 transition-colors cursor-pointer"
                      >
                        <span className="text-[10px] font-bold text-rose-800 dark:text-rose-400 block">
                          {art.categoryName}
                        </span>
                        <p className="text-xs font-serif font-bold text-stone-900 dark:text-stone-100 leading-snug wrap-break-word">
                          {art.title}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
