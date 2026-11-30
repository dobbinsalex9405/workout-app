import { useState } from 'react';
import type { SetType } from '../types';
import { SET_TYPES } from '../setTypes';
import { Sheet } from './Sheet';
import { Icon } from './Icon';
import { t } from '../i18n';

/** Pick a set type. Each row has a "?" that explains how to do it and how it's counted. */
export function SetTypeSheet({ value, onPick, onClose }: { value: SetType; onPick: (t: SetType) => void; onClose: () => void }) {
  const [open, setOpen] = useState<SetType | null>(null);
  return (
    <Sheet title={t('Set type')} onClose={onClose}>
      <div className="type-list">
        {SET_TYPES.map((st) => (
          <div key={st.id} className={`type-row ${st.id} ${value === st.id ? 'on' : ''}`}>
            <div className="type-main">
              <button className="type-pick" onClick={() => onPick(st.id)}>
                <b>{st.label}</b>
                <small>{st.short}</small>
              </button>
              <button className={`help-btn ${open === st.id ? 'on' : ''}`} aria-label={t('What is {name}?', { name: st.label })} aria-expanded={open === st.id} onClick={() => setOpen(open === st.id ? null : st.id)}>
                ?
              </button>
            </div>
            {open === st.id && (
              <div className="type-help">
                <p>
                  <b>{t('How:')}</b> {st.how}
                </p>
                <p>
                  <b>{t('How MyoForge counts it:')}</b> {st.counts}
                </p>
              </div>
            )}
            {value === st.id && <Icon name="check" size={16} className="type-check" />}
          </div>
        ))}
      </div>
    </Sheet>
  );
}
