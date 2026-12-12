'use client';
import { useLocale } from './locale.js';
import { createContext, useContext, useState, type ComponentPropsWithoutRef, type CSSProperties } from 'react';
import { OverlayHost } from './overlay-host.js';

export type Density = 'comfortable' | 'compact';
const DensityContext = createContext<Density>('comfortable');
export function useDensity() { return useContext(DensityContext); }

export type Wildness = 'restrained' | 'standard' | 'wild';
export type ColorScheme = 'light' | 'dark';
export type WildThemeStyle = CSSProperties & Partial<Record<`--rw-${string}`, string | number>>;
export interface ThemeProps extends Omit<ComponentPropsWithoutRef<'div'>, 'style'> {
  density?: Density;
  scheme?: ColorScheme;
  wildness?: Wildness;
  style?: WildThemeStyle;
}

export function Theme({ scheme = 'light', wildness = 'standard', density, children, ...props }: ThemeProps) {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const inherited = useDensity();
  const resolved = density ?? inherited;
  const locale = useLocale();
  return <div lang={locale} {...props} data-rw-density={resolved} data-rw-theme={scheme} data-rw-wildness={wildness}>
    <DensityContext.Provider value={resolved}>
      <OverlayHost.Provider value={host}>{children}</OverlayHost.Provider>
    </DensityContext.Provider>
    <div ref={setHost} data-rw-overlays="" />
  </div>;
}

export const classes = (base: string, custom?: string) => custom ? base + ' ' + custom : base;
