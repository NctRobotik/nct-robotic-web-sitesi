import React from 'react';
import { useTranslation } from 'react-i18next';
import { base, names, Provider, rememberReturn } from '../lib/identity';

export function ProviderIcon({ provider }: { provider: Provider }) {
  if (provider === 'apple') return (
    <svg width="19" height="21" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.53 4.08zM12.03 7.25C11.88 5.02 13.69 3.18 15.77 3c.29 2.58-2.34 4.5-3.74 4.25z" transform="translate(-1.8 -2) scale(1.16)"/>
    </svg>
  );
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.205c0-.638-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.614Z"/>
      <path fill="#34A853" d="M9 18c2.43 0 4.469-.806 5.956-2.181l-2.908-2.258c-.806.54-1.837.859-3.048.859-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A9 9 0 0 0 9 18Z"/>
      <path fill="#FBBC05" d="M3.964 10.709A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.96H.957A9 9 0 0 0 0 9c0 1.452.348 2.827.957 4.041l3.007-2.332Z"/>
      <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.441 1.346l2.581-2.581C13.464.892 11.426 0 9 0A9 9 0 0 0 .957 4.96l3.007 2.33C4.672 5.164 6.656 3.58 9 3.58Z"/>
    </svg>
  );
}

type Props = { providers: Provider[]; target: string | null; disabled: boolean };

export function ProviderButtons({ providers, target, disabled }: Props) {
  const { t } = useTranslation();
  if (!providers.length) return null;
  return (
    <div className="space-y-2.5">
      {providers.map(provider => (
        <form key={provider} action={base + '/' + provider + '/start'} method="post"
              onSubmit={() => rememberReturn(target)}>
          <button disabled={disabled} type="submit"
            className={'w-full flex items-center justify-center gap-3 h-11 rounded-xl border text-sm font-semibold cursor-pointer transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 ' +
              (provider === 'google' ? 'bg-white border-slate-300 text-[#1F1F1F] hover:bg-slate-50' : 'border-black bg-black text-white hover:bg-zinc-800')}>
            <ProviderIcon provider={provider} />
            {t('social.continue', { provider: names[provider] })}
          </button>
        </form>
      ))}
    </div>
  );
}
