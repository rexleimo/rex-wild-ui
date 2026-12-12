'use client';

import { createContext, useContext, type ReactNode } from 'react';

export type Locale = 'zh-CN' | 'en-US';
const Language = createContext<Locale | undefined>(undefined);

/** With no provider, each component retains its original language for compatibility. */
export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <Language.Provider value={locale}>{children}</Language.Provider>;
}

export function useLocale() {
  return useContext(Language);
}
