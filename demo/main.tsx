import { lazy, Suspense, useEffect, useLayoutEffect, useSyncExternalStore, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import '../src/styles.css';
import './workbench.css';
const DocsApp = lazy(() => import('./docs-app').then(module => ({ default: module.DocsApp })));
const Examples = lazy(() => import('./examples'));
const SystemDemo = lazy(() => import('./system-demo'));
const NavigationPattern = lazy(() => import('./command-catalog').then(module => ({ default: module.NavigationPattern })));
const AIWorkbench = lazy(() => import('./ai-workbench'));
const ModelAdmin = lazy(() => import('./model-admin').then(module => ({ default: module.ModelAdmin })));
const TaskQueueDemo = lazy(() => import('./task-queue').then(module => ({ default: module.TaskQueueDemo })));
const RecordsDemo = lazy(() => import('./records').then(module => ({ default: module.RecordsDemo })));

// The keyboard shortcut is available while a route chunk is still in flight.
// Keep only the intent for the current route, never the original key event.
let pendingSearch: string | undefined;
function SearchLoading() {
  useLayoutEffect(() => {
    function handle(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey ||
          !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
      event.preventDefault();
      pendingSearch = window.location.hash;
    }
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, []);
  return <p role="status">正在加载示例…</p>;
}

function SearchRoute({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (pendingSearch === window.location.hash) {
      const command = document.querySelector<HTMLButtonElement>('[aria-keyshortcuts~="Control+K"]');
      if (command) command.click();
      else document.querySelector<HTMLInputElement>('form[role="search"] input[type="search"]')?.focus();
    }
    pendingSearch = undefined;
  }, []);
  return children;
}

function subscribeRoute(update: () => void) {
  const change = () => { pendingSearch = undefined; update(); };
  window.addEventListener('hashchange', change);
  return () => window.removeEventListener('hashchange', change);
}
const getRoute = () => window.location.hash;
function Entry() {
  const route = useSyncExternalStore(subscribeRoute, getRoute);
  if (route === '#/patterns/navigation') return <Suspense fallback={<SearchLoading/>}><SearchRoute><NavigationPattern /></SearchRoute></Suspense>;
  if (route === '#/patterns/ai-workbench' || route === '#/patterns/ai-workbench/code') {
    return <Suspense fallback={<p role="status">正在加载工作台…</p>}><AIWorkbench codeMode={route.endsWith('/code')} /></Suspense>;
  }
  if (route === '#/patterns/model-admin' || route === '#/patterns/model-admin/virtual' || route === '#/patterns/model-admin/pagination') {
    return <Suspense fallback={<p role="status">正在加载模型管理台。</p>}>
      <ModelAdmin key={route} virtual={route.endsWith('/virtual')} large={route.endsWith('/pagination')} />
    </Suspense>;
  }
  if (route === '#/patterns/task-queue') return <Suspense fallback={<p role='status'>正在加载后台任务队列…</p>}><TaskQueueDemo /></Suspense>;
  if (route === '#/patterns/records') return <Suspense fallback={<p role='status'>正在加载预设工作台…</p>}><RecordsDemo /></Suspense>;
  if (route === '#/patterns/system' || route === '#/examples') {
    return <Suspense fallback={<p role="status">正在加载示例…</p>}>
      {route === '#/patterns/system' ? <SystemDemo /> : <Examples />}
    </Suspense>;
  }
  return <Suspense fallback={<SearchLoading/>}><SearchRoute><DocsApp /></SearchRoute></Suspense>;
}
createRoot(document.getElementById('root')!).render(<Entry />);
