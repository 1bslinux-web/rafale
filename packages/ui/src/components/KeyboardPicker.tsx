// KeyboardPicker.tsx — searchable keyboard picker in 3 steps:
// 1) Language  2) Logical layout or variant  3) Physical form (ISO/ANSI × laptop/TKL/full × Win/Mac)
// Live SmartKeyboard preview plus "Auto-detect keyboard" (Web Keyboard API).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { LogicalLayout } from '@rafale/core';
import { SmartKeyboard } from './SmartKeyboard';
import { buildGeometry, ENTER_OPTIONS, FORM_FACTOR_OPTIONS, PLATFORM_OPTIONS } from '../keyboards/geometries';
import type { EnterStyle, FormFactor, GeometryOptions, PlatformStyle } from '../keyboards/types';
import { DEFAULT_GEOMETRY } from '../keyboards/types';
import { findLayout, languageOptions, layoutsForLanguage } from '../keyboards/catalog';
import { detectWebKeyboard, type DetectedKeyboard } from '../keyboards/detect';
import type { KeyboardSelection } from '../settings';
import { colon, identityTranslator, type Translator } from '../i18n/i18n';
import { foldSearch } from '../utils/commands';
import { Dialog } from './ui/Dialog';
import { Icon } from './ui/Icon';

export interface KeyboardPickerProps {
  open: boolean;
  onClose: () => void;
  layouts: readonly LogicalLayout[];
  selection: KeyboardSelection;
  onChange: (next: KeyboardSelection) => void;
  /** Injectable detector (tests, native detection). */
  detect?: () => Promise<DetectedKeyboard | null>;
  t?: Translator;
}

type Step = 0 | 1 | 2;

export function KeyboardPicker({ open, onClose, layouts, selection, onChange, detect, t = identityTranslator }: KeyboardPickerProps) {
  const [step, setStep] = useState<Step>(0);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<KeyboardSelection>(selection);
  const [detectedMsg, setDetectedMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  // Restart the flow when opened; mirror outside selection changes into the draft.
  useEffect(() => {
    if (!open) return;
    setDraft(selection);
    setStep(0);
    setSearch('');
    setDetectedMsg(null);
    setBusy(false);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (open) setDraft(selection);
  }, [selection, open]);

  useEffect(() => {
    if (open && step === 0) searchRef.current?.focus();
  }, [open, step]);

  const languages = useMemo(() => languageOptions(layouts), [layouts]);
  const filteredLanguages = useMemo(() => {
    const q = foldSearch(search);
    if (q === '') return languages;
    return languages.filter(
      (l) => foldSearch(l.label).includes(q) || foldSearch(l.code).includes(q),
    );
  }, [languages, search]);

  const languageLayouts = useMemo(() => {
    const forLang = layoutsForLanguage(layouts, draft.language);
    return forLang.length > 0 ? forLang : [...layouts];
  }, [layouts, draft.language]);

  const previewLayout = useMemo(
    () => findLayout(layouts, draft.layoutId) ?? layouts[0],
    [layouts, draft.layoutId],
  );
  const previewGeometry = useMemo(
    () => buildGeometry({ ...DEFAULT_GEOMETRY, ...draft.geometry }),
    [draft.geometry],
  );

  if (!open || !previewLayout) return null;

  const commit = (next: KeyboardSelection) => {
    const normalized: KeyboardSelection = {
      ...next,
      geometry: { ...next.geometry },
    };
    setDraft(normalized);
    onChange(normalized);
  };

  const pickLanguage = (code: string) => {
    const first = layoutsForLanguage(layouts, code)[0];
    commit({
      ...draft,
      language: code,
      layoutId: first?.id ?? draft.layoutId,
    });
    setStep(1);
  };

  const pickLayout = (layout: LogicalLayout) => {
    commit({ ...draft, language: layout.language, layoutId: layout.id });
    setStep(2);
  };

  const patchGeometry = (patch: Partial<GeometryOptions>) => {
    commit({ ...draft, geometry: { ...draft.geometry, ...patch } });
  };

  const runDetect = async () => {
    setBusy(true);
    setDetectedMsg(null);
    const hit = detect ? await detect() : await detectWebKeyboard(layouts);
    setBusy(false);
    if (hit === null) {
      setDetectedMsg(t('No matching keyboard layout found.'));
      return;
    }
    commit({ ...draft, language: hit.language, layoutId: hit.layoutId });
    const name = findLayout(layouts, hit.layoutId)?.name ?? hit.layoutId;
    setDetectedMsg(`${t('Detected')}${colon(t)}${name}`);
    setStep(2);
  };

  return (
    <Dialog
      open={open && previewLayout !== undefined}
      onClose={onClose}
      ariaLabel={t('Keyboard selector')}
      className="rf-kpicker"
      overlayClassName="rf-kpicker-overlay"
      initialFocusRef={searchRef}
    >
      <div className="rf-kpicker-head">
        <h2>{t('Keyboard')}</h2>
        <div className="rf-kpicker-steps" aria-hidden="true">
          <span className={step === 0 ? 'active' : ''}>{t('1 Language')}</span>
          <span className={step === 1 ? 'active' : ''}>{t('2 Layout')}</span>
          <span className={step === 2 ? 'active' : ''}>{t('3 Keyboard type')}</span>
        </div>
        <button type="button" className="rf-btn rf-btn-icon" aria-label={t('Close')} onClick={onClose}>
          <Icon name="close" />
        </button>
      </div>

      <div className="rf-kpicker-body">
        <section className="rf-kpicker-col">
          {step === 0 && (
            <>
              <input
                ref={searchRef}
                className="rf-kpicker-search"
                type="search"
                aria-label={t('Search languages')}
                placeholder={t('Search languages…')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <div className="rf-kpicker-list">
                {filteredLanguages.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    className={`rf-kpicker-item${draft.language === lang.code ? ' active' : ''}`}
                    aria-label={lang.label}
                    aria-pressed={draft.language === lang.code}
                    onClick={() => pickLanguage(lang.code)}
                  >
                    {lang.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <button type="button" className="rf-linkbtn" onClick={() => setStep(0)}>
                ← {t('Languages')}
              </button>
              <div className="rf-kpicker-list">
                {languageLayouts.map((layout) => (
                  <button
                    key={layout.id}
                    type="button"
                    className={`rf-kpicker-item${draft.layoutId === layout.id ? ' active' : ''}`}
                    aria-label={layout.name}
                    aria-pressed={draft.layoutId === layout.id}
                    onClick={() => pickLayout(layout)}
                  >
                    {layout.name}
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <button type="button" className="rf-linkbtn" onClick={() => setStep(1)}>
                ← {t('Layouts')}
              </button>
              <div className="rf-kpicker-options">
                <label className="rf-field">
                  <span>{t('Enter style')}</span>
                  <select
                    value={draft.geometry.enter}
                    onChange={(e) => patchGeometry({ enter: e.target.value as EnterStyle })}
                  >
                    {ENTER_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {t(o.label)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="rf-field">
                  <span>{t('Keyboard type')}</span>
                  <select
                    value={draft.geometry.formFactor}
                    onChange={(e) => patchGeometry({ formFactor: e.target.value as FormFactor })}
                  >
                    {FORM_FACTOR_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {t(o.label)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="rf-field">
                  <span>{t('Platform')}</span>
                  <select
                    value={draft.geometry.platform}
                    onChange={(e) => patchGeometry({ platform: e.target.value as PlatformStyle })}
                  >
                    {PLATFORM_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          )}

          <div className="rf-kpicker-actions">
            <button type="button" className="rf-btn" onClick={() => void runDetect()} disabled={busy}>
              {t('Auto-detect keyboard')}
            </button>
            {step === 2 && (
              <button type="button" className="rf-btn rf-btn-primary" onClick={onClose}>
                {t('Done')}
              </button>
            )}
          </div>
          {detectedMsg !== null && (
            <p className="rf-kpicker-msg" role="status" aria-live="polite">
              {detectedMsg}
            </p>
          )}
        </section>

        <section className="rf-kpicker-preview" aria-label={t('Keyboard preview')}>
          <div className="rf-kpicker-preview-label">
            {previewLayout.name} · {previewLayout.languageLabel}
          </div>
          <SmartKeyboard layout={previewLayout} geometry={previewGeometry} compact />
          <div className="rf-kpicker-preview-meta">{previewGeometry.label}</div>
        </section>
      </div>
    </Dialog>
  );
}
