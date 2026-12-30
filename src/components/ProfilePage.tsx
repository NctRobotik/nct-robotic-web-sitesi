import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { User, KeyRound, CheckCircle2, AlertCircle } from 'lucide-react';
import { api, ApiError } from '../lib/api';
import { identity, names, suggestNames, visitor, Visitor } from '../lib/identity';
import { ProviderIcon } from './ProviderButtons';

interface ProfilePageProps {
  checkingAuth: boolean;
  user: Visitor | null;
  onUserUpdate: (user: Visitor) => void;
}

export const ProfilePage: React.FC<ProfilePageProps> = ({ user, onUserUpdate, checkingAuth }) => {
  const navigate = useNavigate();
  const { t } = useTranslation();
  useEffect(() => { window.scrollTo(0, 0); }, []);
  useEffect(() => {
    if (!checkingAuth && !user) navigate('/login', { replace: true });
  }, [checkingAuth, user, navigate]);

  if (checkingAuth || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-slate-500 font-medium text-sm">{t('profile.loading')}</div>
      </div>
    );
  }

  return <ProfileForm key={user.provider ? user.account_id : user.email} user={user} onUserUpdate={onUserUpdate} />;
};

function ProfileForm({ user, onUserUpdate }: {
  user: Visitor; onUserUpdate: ProfilePageProps['onUserUpdate'];
}) {
  const { t, i18n } = useTranslation();
  const incomplete = user.provider && !user.name && !user.surname;
  const draft = incomplete ? suggestNames(user.email, i18n.resolvedLanguage || 'en') : null;
  const [name, setName] = useState(user.name || draft?.name || '');
  const [surname, setSurname] = useState(user.surname || draft?.surname || '');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Password fields
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (profileBusy) return;
    setProfileSuccess(null);
    if (!name.trim()) {
      setProfileError(t('profile.personalInfo.nameRequiredError'));
      return;
    }

    setProfileBusy(true);
    setProfileError(null);

    try {
      const updated = user.provider
        ? visitor(await identity.updateProfile(user.account_id, name.trim(), surname.trim()))
        : await api.updateMe(name.trim(), surname.trim() || undefined);
      setName(updated.name || '');
      setSurname(updated.surname || '');
      onUserUpdate(updated);
      setProfileSuccess(t('profile.personalInfo.success'));
    } catch (err) {
      if (user.provider && err instanceof ApiError && [401, 409].includes(err.status)) {
        window.location.replace('/login');
        return;
      }
      if (!user.provider && err instanceof ApiError) {
        setProfileError(err.message);
      } else {
        setProfileError(t('profile.personalInfo.error'));
      }
    } finally {
      setProfileBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordBusy) return;
    if (!oldPassword || !newPassword) {
      setPasswordError(t('profile.passwordChange.fillAllError'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError(t('profile.passwordChange.mismatchError'));
      return;
    }

    setPasswordBusy(true);
    setPasswordSuccess(null);
    setPasswordError(null);

    try {
      await api.resetMyPassword(oldPassword, newPassword);
      setPasswordSuccess(t('profile.passwordChange.success'));
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      if (err instanceof ApiError) {
        setPasswordError(err.message);
      } else {
        setPasswordError(t('profile.passwordChange.error'));
      }
    } finally {
      setPasswordBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8 text-left">
      <div className={`mx-auto space-y-8 ${user.provider ? 'max-w-xl' : 'max-w-4xl'}`}>

        {/* Page Header */}
        <div className="border-b border-slate-200 pb-5">
          <h1 className="text-3xl font-black text-[#111827] tracking-tight">{t('profile.pageTitle')}</h1>
          <p className="mt-2 text-sm text-slate-500 font-medium">
            {user.provider ? (
              <span className="flex items-center gap-2">
                <ProviderIcon provider={user.provider} />
                {t('social.signedIn', { provider: names[user.provider] })}
              </span>
            ) : t('profile.pageSubtitle')}
          </p>
        </div>

        <div className={user.provider ? '' : 'grid grid-cols-1 md:grid-cols-2 gap-8 items-start'}>

          {/* Card 1: Personal Profile */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-[#FF7417]/10 rounded-xl text-[#FF7417]">
                <User className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-[#111827]">{t('profile.personalInfo.title')}</h2>
            </div>

            <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-xl border border-slate-100">
              <div className="shrink-0 h-12 w-12 rounded-full bg-[#FF7417] text-white flex items-center justify-center text-lg font-extrabold shadow-inner">
                {user.name?.[0]?.toLocaleUpperCase() || <User className="w-6 h-6" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[#111827] truncate">
                  {user.name ? [user.name, user.surname].filter(Boolean).join(' ') : t('profile.complete')}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-xs text-slate-500 font-mono truncate">{user.email}</span>
                  {user.role && <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FF7417]/10 text-[#FF7417] border border-[#FF7417]/20 uppercase tracking-wider">
                    {user.role}
                  </span>}
                </div>
              </div>
            </div>
            {incomplete && (
              <p className="text-sm leading-relaxed text-slate-600">
                {draft ? t('profile.review') : t('profile.enter')}
              </p>
            )}
            {user.linked && <p className="text-sm text-slate-500">{t('social.connected')}</p>}

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              {profileSuccess && (
                <div role="status" className="p-4 rounded-xl bg-green-50 border border-green-200 text-green-700 text-xs sm:text-sm flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-green-600" />
                  <span>{profileSuccess}</span>
                </div>
              )}
              {profileError && (
                <div role="alert" className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{profileError}</span>
                </div>
              )}

              <div>
                <label htmlFor="profile-name" className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  {t('profile.personalInfo.nameLabel')}
                </label>
                <input
                  type="text"
                  id="profile-name"
                  autoComplete="given-name"
                  maxLength={255}
                  required
                  placeholder={t('profile.personalInfo.namePlaceholder')}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-11 px-4 rounded-xl bg-white border border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-[#FF7417]"
                />
              </div>

              <div>
                <label htmlFor="profile-surname" className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  {t('profile.personalInfo.surnameLabel')}
                </label>
                <input
                  type="text"
                  id="profile-surname"
                  autoComplete="family-name"
                  maxLength={255}
                  placeholder={t('profile.personalInfo.surnamePlaceholder')}
                  value={surname}
                  onChange={(e) => setSurname(e.target.value)}
                  className="w-full h-11 px-4 rounded-xl bg-white border border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-[#FF7417]"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={profileBusy}
                  className="w-full h-11 flex items-center justify-center bg-[#FF7417] hover:bg-[#D35A00] text-white font-bold text-sm rounded-xl transition-colors disabled:bg-slate-300"
                >
                  {profileBusy ? t('profile.personalInfo.updating') : t('profile.personalInfo.updateButton')}
                </button>
              </div>
            </form>
          </div>

          {!user.provider && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-[#FF7417]/10 rounded-xl text-[#FF7417]">
                  <KeyRound className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-[#111827]">{t('profile.passwordChange.title')}</h2>
              </div>

              <form onSubmit={handleResetPassword} className="space-y-4">
                {passwordSuccess && (
                  <div className="p-4 rounded-xl bg-green-50 border border-green-200 text-green-700 text-xs sm:text-sm flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-green-600" />
                    <span>{passwordSuccess}</span>
                  </div>
              )}
                {passwordError && (
                  <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                    <span>{passwordError}</span>
                  </div>
              )}

                <div>
                  <label htmlFor="old-password" className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    {t('profile.passwordChange.oldPasswordLabel')}
                  </label>
                  <input
                    type="password"
                    id="old-password"
                    required
                    placeholder="••••••••"
                    value={oldPassword}
                    onChange={(e) => setOldPassword(e.target.value)}
                    className="w-full h-11 px-4 rounded-xl bg-white border border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-[#FF7417]"
                />
                </div>

                <div>
                  <label htmlFor="new-password" className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    {t('profile.passwordChange.newPasswordLabel')}
                  </label>
                  <input
                    type="password"
                    id="new-password"
                    required
                    placeholder="••••••••"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full h-11 px-4 rounded-xl bg-white border border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-[#FF7417]"
                />
                </div>

                <div>
                  <label htmlFor="confirm-password" className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    {t('profile.passwordChange.confirmPasswordLabel')}
                  </label>
                  <input
                    type="password"
                    id="confirm-password"
                    required
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full h-11 px-4 rounded-xl bg-white border border-slate-200 text-slate-900 text-sm focus:outline-none focus:border-[#FF7417]"
                />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={passwordBusy}
                    className="w-full h-11 flex items-center justify-center bg-[#FF7417] hover:bg-[#D35A00] text-white font-bold text-sm rounded-xl transition-colors disabled:bg-slate-300"
                >
                    {passwordBusy ? t('profile.passwordChange.updating') : t('profile.passwordChange.updateButton')}
                  </button>
                </div>
              </form>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
