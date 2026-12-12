import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useLocale } from './locale.js';
import { Button } from './button.js';

export interface CodeSnippet {
  code: string;
  language?: string;
}
export const OpenCodeContext = createContext<((snippet: CodeSnippet) => void) | undefined>(undefined);

export interface CodeBlockProps extends CodeSnippet {
  label: string;
  onOpenCode?: (snippet: CodeSnippet) => void;
  openLabel?: string;
  copyLabel?: string;
  copiedLabel?: string;
  copyErrorLabel?: string;
}
export function CodeBlock({code,label,language,onOpenCode,openLabel,copyLabel,copiedLabel: copied,copyErrorLabel: failed}:CodeBlockProps){
  const en = useLocale() === 'en-US';
  openLabel ??= en ? 'Open canvas' : '打开画布';
  copyLabel ??= en ? 'Copy code' : '复制代码';
  const copiedLabel = copied ?? (en ? 'Copied' : '已复制');
  const copyErrorLabel = failed ?? (en ? 'Copy failed. Select the code manually.' : '复制失败，可手动选择代码。');
  const openFromChat = useContext(OpenCodeContext);
  const open = onOpenCode ?? openFromChat;
  const [status,setStatus]=useState('');
  const request=useRef(0);
  useEffect(()=>{ setStatus(''); return ()=>{request.current++;}; },[code]);
  async function copy(){
    const id=++request.current;
    setStatus('');
    try {
      await navigator.clipboard.writeText(code);
      if(id===request.current) setStatus(copiedLabel);
    } catch {
      if(id===request.current) setStatus(copyErrorLabel);
    }
  }
  return <figure className="rw-code-block">
    <figcaption><strong>{label}</strong>{language&&<span>{language}</span>}
      <Button variant="secondary" size="sm" onClick={copy}>{copyLabel}</Button>
      {open && <Button size="sm" onClick={() => open({code, language})}>{openLabel}</Button>}
    </figcaption>
    <pre tabIndex={0} aria-label={label}><code>{code}</code></pre>
    <div role="status">{status}</div>
  </figure>;
}
