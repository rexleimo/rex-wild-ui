'use client';
import { forwardRef, type ComponentPropsWithoutRef } from 'react';
import { useRender } from '@base-ui/react/use-render';
import { classes } from './theme.js';

export type CardProps = ComponentPropsWithoutRef<'div'> & {
  density?: 'normal' | 'comfortable' | 'compact' | 'flush';
  render?: useRender.RenderProp;
};
export const Card = forwardRef<HTMLDivElement, CardProps>(function Card({ density, render, className, ...props }, ref) {
  return useRender({ defaultTagName: 'div', render, ref, props: {
    ...props, className: classes(render ? 'rw-card rw-card-rendered' : 'rw-card', className), 'data-density': density,
  } });
});

export interface BadgeProps extends ComponentPropsWithoutRef<'span'> {
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
}
export function Badge({ tone = 'neutral', className, ...props }: BadgeProps) {
  return <span {...props} data-tone={tone} className={classes('rw-badge', className)} />;
}

export function CardHeader({ className, ...props }: ComponentPropsWithoutRef<'div'>) {
  return <div {...props} className={classes('rw-card-header', className)} />;
}
export function CardTitle({ as: Heading = 'h3', className, ...props }: ComponentPropsWithoutRef<'h3'> & { as?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' }) {
  return <Heading {...props} className={classes('rw-card-title', className)} />;
}
export function CardDescription({ className, ...props }: ComponentPropsWithoutRef<'p'>) {
  return <p {...props} className={classes('rw-card-description', className)} />;
}
export function CardContent({ className, ...props }: ComponentPropsWithoutRef<'div'>) {
  return <div {...props} className={classes('rw-card-content', className)} />;
}
export function CardFooter({ className, ...props }: ComponentPropsWithoutRef<'div'>) {
  return <div {...props} className={classes('rw-card-footer', className)} />;
}
export function CardAction({ className, ...props }: ComponentPropsWithoutRef<'div'>) {
  return <div {...props} className={classes('rw-card-action', className)} />;
}
