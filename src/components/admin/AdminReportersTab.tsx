import { Edit3, Lock, Trash2, Upload, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { StaffRole } from '../../types/news';
import { STAFF_ROLE_META } from '../../utils/dateAndFormat';
import { AdminTab, uploadMediaFromDevice } from './adminTypes';

export function AdminReportersTab({
  allowedTabs,
  onUseBylineInEditor,
}: {
  allowedTabs: AdminTab[];
  onUseBylineInEditor: (name: string, designation: string) => void;
}) {
  const { reporters, saveReporter, deleteReporter, showToast } = useApp();

  const [repFormId, setRepFormId] = useState<string | null>(null);
  const [repName, setRepName] = useState('');
  const [repDesignation, setRepDesignation] = useState('Staff Reporter');
  const [repBeat, setRepBeat] = useState('');
  const [repEmail, setRepEmail] = useState('');
  const [repUsername, setRepUsername] = useState('');
  const [repRole, setRepRole] = useState<StaffRole>('news_editor');
  const [repPassword, setRepPassword] = useState('');
  const [repHasPassword, setRepHasPassword] = useState(false);
  const [repPhotoUrl, setRepPhotoUrl] = useState('');
  const [repBio, setRepBio] = useState('');
  const [repActive, setRepActive] = useState(true);
  const [uploadingRepPhoto, setUploadingRepPhoto] = useState(false);
  const [savingRep, setSavingRep] = useState(false);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 text-xs">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!repName.trim()) return;
          setSavingRep(true);
          try {
            const ok = await saveReporter({
              id: repFormId || `rep-${Date.now()}`,
              name: repName.trim(),
              designation: repDesignation.trim() || 'Staff Reporter',
              beat: repBeat.trim() || undefined,
              email: repEmail.trim() || undefined,
              username: repUsername.trim() || undefined,
              role: repUsername.trim() ? repRole : undefined,
              hasPassword: repHasPassword || Boolean(repPassword),
              password: repPassword || undefined,
              photoUrl: repPhotoUrl.trim() || undefined,
              bio: repBio.trim() || undefined,
              isActive: repActive,
              updatedAt: new Date().toISOString(),
            });
            if (ok) {
              setRepFormId(null);
              setRepName('');
              setRepDesignation('Staff Reporter');
              setRepBeat('');
              setRepEmail('');
              setRepUsername('');
              setRepRole('news_editor');
              setRepPassword('');
              setRepHasPassword(false);
              setRepPhotoUrl('');
              setRepBio('');
              setRepActive(true);
            }
          } finally {
            setSavingRep(false);
          }
        }}
        className="lg:col-span-4 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2 h-fit"
      >
        <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2">
          <h2 className="font-serif font-bold text-sm flex items-center gap-1.5">
            <UserCheck className="w-4 h-4 text-rose-800" />
            <span>{repFormId ? 'Edit Reporter & Staff Access' : 'Add Reporter (Protibedok)'}</span>
          </h2>
          {repFormId && (
            <button
              type="button"
              onClick={() => {
                setRepFormId(null);
                setRepName('');
                setRepDesignation('Staff Reporter');
                setRepBeat('');
                setRepEmail('');
                setRepUsername('');
                setRepRole('news_editor');
                setRepPassword('');
                setRepHasPassword(false);
                setRepPhotoUrl('');
                setRepBio('');
              }}
              className="text-rose-800 font-bold cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        <div>
          <label className="font-bold block mb-1">Full Name *</label>
          <input
            type="text"
            required
            value={repName}
            onChange={(e) => setRepName(e.target.value)}
            placeholder="e.g. Tariq Mahmud"
            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
        </div>
        <div>
          <label className="font-bold block mb-1">Designation *</label>
          <input
            type="text"
            required
            value={repDesignation}
            onChange={(e) => setRepDesignation(e.target.value)}
            placeholder="Senior Correspondent"
            className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
        </div>

        <div className="p-2.5 rounded bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700 space-y-2">
          <div className="flex items-center gap-1.5 font-bold text-rose-800 dark:text-amber-300">
            <Lock className="w-3.5 h-3.5" />
            <span>Staff Login Credentials &amp; Role Access</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="font-bold block mb-1">Login Username</label>
              <input
                type="text"
                autoComplete="off"
                value={repUsername}
                onChange={(e) => setRepUsername(e.target.value)}
                placeholder="e.g. tariq.editor"
                className="w-full px-3 py-2 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded font-mono"
              />
            </div>
            <div>
              <label className="font-bold block mb-1">
                Password {repHasPassword ? '(Optional update)' : repUsername.trim() ? '*' : ''}
              </label>
              <input
                type="password"
                autoComplete="new-password"
                value={repPassword}
                onChange={(e) => setRepPassword(e.target.value)}
                placeholder={repHasPassword ? 'Leave blank to keep' : 'Min 6 chars'}
                className="w-full px-3 py-2 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
              />
            </div>
          </div>
          <div>
            <label className="font-bold block mb-1">Assigned Role (Strict Desk Access)</label>
            <select
              value={repRole}
              onChange={(e) => setRepRole(e.target.value as StaffRole)}
              className="w-full px-2.5 py-2 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded"
            >
              {(Object.keys(STAFF_ROLE_META) as StaffRole[]).map((roleKey) => (
                <option key={roleKey} value={roleKey}>
                  {STAFF_ROLE_META[roleKey].label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-stone-500 mt-1">
              {STAFF_ROLE_META[repRole]?.description}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="font-bold block mb-1">News Beat</label>
            <input
              type="text"
              value={repBeat}
              onChange={(e) => setRepBeat(e.target.value)}
              placeholder="Politics / World"
              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            />
          </div>
          <div>
            <label className="font-bold block mb-1">Desk Email</label>
            <input
              type="email"
              value={repEmail}
              onChange={(e) => setRepEmail(e.target.value)}
              placeholder="desk@alamivo.com"
              className="w-full px-3 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
            />
          </div>
        </div>
        <div>
          <label className="font-bold block mb-1">Reporter Photo (Upload from Device)</label>
          <div className="flex items-center gap-3">
            {repPhotoUrl && (
              <img
                src={repPhotoUrl}
                alt={repName || 'Reporter'}
                className="w-12 h-12 rounded-full object-cover border border-stone-300 dark:border-stone-700 shrink-0"
              />
            )}
            <label className="flex-1 py-2 px-3 rounded bg-stone-100 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 font-bold flex items-center justify-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingRepPhoto ? 'Uploading...' : 'Upload Photo'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploadingRepPhoto(true);
                  try {
                    const uploaded = await uploadMediaFromDevice(file, 'profile', showToast);
                    if (uploaded?.url) setRepPhotoUrl(uploaded.url);
                  } finally {
                    setUploadingRepPhoto(false);
                    e.target.value = '';
                  }
                }}
              />
            </label>
          </div>
        </div>
        <div>
          <label className="font-bold block mb-1">Bio / Credentials</label>
          <textarea
            rows={2}
            value={repBio}
            onChange={(e) => setRepBio(e.target.value)}
            className="w-full p-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded"
          />
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={repActive}
            onChange={(e) => setRepActive(e.target.checked)}
            className="accent-rose-800"
          />
          <span className="font-semibold">Active in Newsroom Roster &amp; Login Enabled</span>
        </label>
        <button
          type="submit"
          disabled={savingRep}
          className="w-full py-2.5 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded cursor-pointer disabled:opacity-60"
        >
          {savingRep ? 'Saving...' : repFormId ? 'Update Reporter' : 'Save Reporter'}
        </button>
      </form>

      <div className="lg:col-span-8 bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-3 space-y-2">
        <h3 className="font-serif font-bold text-sm border-b border-stone-200 dark:border-stone-800 pb-1.5">
          Newsroom Reporters &amp; Correspondents ({reporters.length})
        </h3>
        <div className="divide-y divide-stone-200 dark:divide-stone-800">
          {reporters.map((rep) => (
            <div key={rep.id} className="py-2 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                {rep.photoUrl ? (
                  <img
                    src={rep.photoUrl}
                    alt={rep.name}
                    className="w-11 h-11 rounded-full object-cover border border-stone-200 dark:border-stone-700 shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-full bg-rose-900 text-white flex items-center justify-center font-bold shrink-0">
                    {rep.name.charAt(0)}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="font-bold text-sm truncate">{rep.name}</p>
                    {rep.username && (
                      <span className="px-1.5 py-0.5 rounded bg-stone-100 dark:bg-stone-800 font-mono text-[10px] text-stone-700 dark:text-stone-300">
                        @{rep.username}
                      </span>
                    )}
                    {rep.role && STAFF_ROLE_META[rep.role] && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                        {STAFF_ROLE_META[rep.role].label}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-rose-800 dark:text-rose-400 font-semibold">
                    {rep.designation}
                    {rep.beat ? ` · ${rep.beat}` : ''}
                  </p>
                  {rep.bio && (
                    <p className="text-[11px] text-stone-500 line-clamp-1">{rep.bio}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {allowedTabs.includes('editor') && (
                  <button
                    type="button"
                    onClick={() => onUseBylineInEditor(rep.name, rep.designation)}
                    className="px-2.5 py-1 rounded bg-rose-900 text-white font-bold cursor-pointer"
                  >
                    Use Byline
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setRepFormId(rep.id);
                    setRepName(rep.name);
                    setRepDesignation(rep.designation);
                    setRepBeat(rep.beat || '');
                    setRepEmail(rep.email || '');
                    setRepUsername(rep.username || '');
                    setRepRole(rep.role || 'news_editor');
                    setRepPassword('');
                    setRepHasPassword(Boolean(rep.hasPassword));
                    setRepPhotoUrl(rep.photoUrl || '');
                    setRepBio(rep.bio || '');
                    setRepActive(rep.isActive);
                  }}
                  className="p-1.5 rounded bg-stone-100 dark:bg-stone-800 cursor-pointer"
                  title="Edit Reporter"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void deleteReporter(rep.id);
                  }}
                  className="p-1.5 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                  title="Delete Reporter"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
