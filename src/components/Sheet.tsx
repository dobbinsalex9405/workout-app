import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {Icon} from './Icon';
import {t} from '../i18n';

/** Bottom sheet. Its own content scrolls; the page behind does not move. */
export function Sheet({ title, onClose, children, actions }: { title?: string; onClose: () => void; children: ReactNode; actions?: ReactNode }) {
  const popup=useRef<HTMLDivElement>(null)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const stack=document.querySelectorAll('.sheet-wrap')
      if(e.key==='Escape'&&!e.defaultPrevented&&stack[stack.length-1]===popup.current){
        e.preventDefault();onClose()
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  return createPortal(
    <div className="sheet-wrap" ref={popup} onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        {(title || actions) && (
          <div className="sheet-title">
            <h2>{title}</h2>
            {actions??<button className="icon-btn" aria-label={t('Close')} onClick={onClose}><Icon name="close" size={20}/></button>}
          </div>
        )}
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
