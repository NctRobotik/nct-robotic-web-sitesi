import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import { AuthLayout, FormInput, PasswordInput, AuthButton, AuthError } from './AuthComponents';
import { ProviderButtons } from './ProviderButtons';
import { api, ApiError } from '../lib/api';
import { finishLogin, identity, names, Pending, Provider, safeReturn, savedReturn } from '../lib/identity';

export function LoginPage() {
  const { t } = useTranslation();
  const expired = t('social.expired');
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const status = params.get('status');
  const complete = location.pathname === '/login/complete';
  const recovering = status === 'account_exists';
  // finishLogin clears sessionStorage before the browser leaves. Preserve this
  // navigation's destination across state updates while that redirect is in flight.
  const target = useMemo(() =>
    safeReturn(new URLSearchParams(location.search).get('redirect_uri')) ||
      (complete || recovering ? savedReturn() : null),
    [location.key, location.search, complete, recovering]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [proof, setProof] = useState<{ bearer?: string } | null>(null);
  const [checking, setChecking] = useState(complete || recovering);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nct = pending?.methods.includes('nct');
  const source = pending ? names[pending.provider] : '';
  const suffix = target ? '?redirect_uri=' + encodeURIComponent(target) : '';

  useEffect(() => {
    let active = true;
    setChecking(complete || recovering);
    setError(status === 'cancelled' ? t('social.cancelled')
      : status === 'failed' ? t('social.failed') : null);
    setPending(null);
    setProof(null);
    setPassword('');
    setEmail('');
    if (!complete) identity.providers().then(list => { if (active) setProviders(list); }).catch(() => {});
    async function restore() {
      try {
        const session = complete ? await identity.session() : null;
        const match = await identity.pending().catch(err => {
          if (err instanceof ApiError && err.status === 404) return null;
          throw err;
        });
        if (!active) return;
        if (session) {
          if (!match || !match.methods.includes(session.provider) ||
              session.email.toLowerCase() !== match.email.toLowerCase() || session.provider === match.provider) {
            // Direct first-time sign-ins can complete their profile here. Keep
            // explicit application return destinations and linking flows intact.
            finishLogin(target || (!session.name ? '/profile' : null));
            return;
          }
          setProof({});
        }
        if (!match) { setError(expired); return; }
        setPending(match);
        setEmail(match.email);
      } catch {
        if (active && complete) navigate('/login?status=failed', { replace: true });
        else if (active) setError(expired);
      } finally {
        if (active) setChecking(false);
      }
    }
    if (recovering || complete) void restore();
    return () => { active = false; };
  }, [complete, recovering, status, target]);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.signIn(email, password);
      setPassword('');
      if (pending) {
        setProof({ bearer: data.access_token });
      } else {
        // A legacy login must not depend on an optional provider being available.
        const previous = await identity.session().catch(() => null);
        if (previous) await identity.logout();
        finishLogin(target);
      }
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? t('social.bad')
        : err instanceof ApiError && err.status === 403 ? t('social.verify')
        : t('login.connectionError'));
    } finally { setLoading(false); }
  }

  async function link() {
    if (loading || !proof) return;
    setLoading(true);
    setError(null);
    try {
      await identity.link(proof.bearer);
      finishLogin(target);
    } catch (err) {
      setError(err instanceof ApiError && [401, 404].includes(err.status) ? expired
        : t('social.linkFailed'));
    } finally { setLoading(false); }
  }

  async function resend() {
    setLoading(true);
    try {
      await api.resendVerificationEmail(email);
      navigate('/verify-email?link=1', { state: { email } });
    } catch { setError(t('login.connectionError')); }
    finally { setLoading(false); }
  }

  const choices = pending ? providers.filter(p => pending.methods.includes(p)) : providers;
  const showPassword = !pending || nct;
  const back = <Link to={'/login' + suffix} className="block text-center text-sm text-slate-500 hover:underline">{t('social.other')}</Link>;

  if (checking) return <AuthLayout title={t('profile.loading')} subtitle="">
    <div className="h-1 rounded-full bg-orange-200 animate-pulse" role="status" />
  </AuthLayout>;

  if (proof && pending) return (
    <AuthLayout title={t('social.linkTitle', { provider: source })} subtitle={t('account.signedIn')}>
      <div className="space-y-5">
        <p className="text-sm leading-relaxed text-slate-600">
          <strong className="break-all text-slate-900">{email}</strong><br />{t('social.confirm', { provider: source })}
        </p>
        <AuthError message={error} />
        <AuthButton type="button" onClick={link} loading={loading}>{t('social.link')}</AuthButton>
        <button type="button" disabled={loading} onClick={() => finishLogin(target)}
          className="w-full text-sm font-semibold text-slate-600 hover:underline">{t('social.skip')}</button>
      </div>
    </AuthLayout>
  );

  return (
    <AuthLayout title={pending ? t('social.exists') : t('login.title')}
      subtitle={pending ? (nct ? t('social.recover')
        : t('social.original'))
        : t('login.subtitle')}>
      <div className="space-y-4">
        <AuthError message={error} />
        {params.get('verified') === 'true' && (
          <p className="p-3 rounded-xl bg-green-50 text-green-700 text-sm">{t('login.verifiedSuccess')}</p>
        )}
        {pending && <p className="bg-orange-50 rounded-xl p-3 text-sm text-slate-700">
          {!nct && <strong className="block break-all mb-1">{email}</strong>}
          {t('social.hint', { provider: source })}
        </p>}
        <ProviderButtons providers={choices} target={target} disabled={loading} />
        {choices.length > 0 && showPassword && <div className="flex items-center gap-3 text-xs font-medium text-slate-500">
          <span className="h-px flex-1 bg-slate-200" />{t('social.or')}<span className="h-px flex-1 bg-slate-200" />
        </div>}
        {showPassword && <form onSubmit={signIn} className="space-y-4">
          <FormInput label={t('login.emailLabel')} id="login-email" type="email" required autoComplete="username"
            placeholder={t('login.emailPlaceholder')} value={email} readOnly={!!pending} onChange={e => setEmail(e.target.value)} />
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="text-xs font-bold text-[#111827] uppercase tracking-wider">{t('login.passwordLabel')}</label>
              <Link to={pending ? '/forgot-password?link=1' : '/forgot-password' + suffix}
                state={pending ? { email } : null} className="text-xs sm:text-sm font-semibold text-[#FF7417] hover:underline">
                {t('login.forgotPassword')}
              </Link>
            </div>
            <PasswordInput label="" id="login-password" required autoComplete="current-password" placeholder={t('login.passwordPlaceholder')}
              value={password} onChange={e => setPassword(e.target.value)} />
          </div>
          {pending?.actions.includes('resend_verification') &&
            <button type="button" onClick={resend} disabled={loading} className="text-orange-600 text-sm font-semibold">{t('social.resend')}</button>}
          <AuthButton loading={loading}>{t('login.submitButton')}</AuthButton>
        </form>}
        {pending ? back : <div className="text-center text-xs sm:text-sm text-slate-500 font-medium pt-4 border-t border-slate-100">
          {t('login.noAccountPrompt')} <Link to={'/signup' + suffix} className="text-[#FF7417] font-bold hover:underline">{t('login.signupLink')}</Link>
        </div>}
      </div>
    </AuthLayout>
  );
}
