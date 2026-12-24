// CopyDesk.tsx — bring your own text: a dropped .txt / .md / code file, or text pasted with
// Ctrl+V, is cleaned (quotes, dashes, invisible characters, Markdown, characters your keyboard
// cannot type) and opened in Flow, as a lesson, or in Zen. Texts are kept for later.
import { useEffect, useMemo, useState } from 'react';
import { COPY_DESK_MAX_LENGTH, cleanText, looksLikeCode, splitTextParts } from '@rafale/core';
import type { CleanKind, LogicalLayout } from '@rafale/core';
import type { Translator } from '../i18n/i18n';
import { canTypeOn } from '../keyboards/typeable';
import { textStore, titleFor, useSavedTexts } from '../history/texts';
import { Button } from './ui/Button';
import { Dialog } from './ui/Dialog';
import { Icon } from './ui/Icon';
import { Segmented } from './ui/Segmented';

export type CopyDeskTarget = 'flow' | 'training' | 'zen';

export interface CopyDeskSource {
  text: string;
  fileName?: string;
}

export interface CopyDeskProps {
  open: boolean;
  /** What was dropped or pasted; null opens an empty desk. */
  source: CopyDeskSource | null;
  layout: LogicalLayout;
  t: Translator;
  onClose: () => void;
  onUse: (target: CopyDeskTarget, text: { title: string; text: string; kind: CleanKind }) => void;
}

export function CopyDesk({ open, source, layout, t, onClose, onUse }: CopyDeskProps) {
  const [raw, setRaw] = useState('');
  const [fileName, setFileName] = useState<string | undefined>(undefined);
  const [kind, setKind] = useState<CleanKind>('prose');
  const [keepParagraphs, setKeepParagraphs] = useState(true);
  const [title, setTitle] = useState('');
  const [titleEdited, setTitleEdited] = useState(false);
  const [save, setSave] = useState(true);
  const [partIndex, setPartIndex] = useState(0);
  const saved = useSavedTexts();

  useEffect(() => {
    if (!open) return;
    const text = source?.text ?? '';
    setRaw(text);
    setFileName(source?.fileName);
    setKind(looksLikeCode(text, source?.fileName ?? '') ? 'code' : 'prose');
    setTitleEdited(false);
    setPartIndex(0);
  }, [open, source]);

  const canType = useMemo(() => canTypeOn(layout), [layout]);
  const cleaned = useMemo(
    () =>
      cleanText(raw, {
        kind,
        stripMarkdown: kind === 'prose',
        keepParagraphs,
        keepIndent: kind === 'code',
        canType,
        maxLength: COPY_DESK_MAX_LENGTH,
      }),
    [raw, kind, keepParagraphs, canType],
  );
  const parts = useMemo(() => splitTextParts(cleaned.text), [cleaned.text]);
  const safePart = parts.length === 0 ? 0 : Math.min(partIndex, parts.length - 1);
  const activePart = parts.length > 0 ? parts[safePart]! : '';
  const autoTitle = titleFor(cleaned.text, fileName);
  const finalTitle = titleEdited && title.trim().length > 0 ? title.trim() : autoTitle;
  const ready = cleaned.text.trim().length >= 3;

  const use = (target: CopyDeskTarget) => {
    if (!ready) return;
    if (save) textStore().save({ title: finalTitle, text: cleaned.text, kind });
    const useTitle = parts.length > 1 ? `${finalTitle} (${safePart + 1}/${parts.length})` : finalTitle;
    onUse(target, { title: useTitle, text: activePart, kind });
  };

  return (
    <Dialog open={open} onClose={onClose} ariaLabel={t('Your text')} className="rf-desk">
      <div className="rf-desk-head">
        <h2>{t('Your text')}</h2>
        <Button variant="icon" onClick={onClose} aria-label={t('Close')}>
          <Icon name="close" />
        </Button>
      </div>
      <div className="rf-desk-body">
        <div className="rf-desk-col">
          <label className="rf-desk-label" htmlFor="rf-desk-raw">
            {fileName !== undefined ? fileName : t('Paste or drop a text file here')}
          </label>
          <textarea
            id="rf-desk-raw"
            className="rf-desk-raw"
            value={raw}
            spellCheck={false}
            placeholder={t('Paste a text, or drop a .txt, .md or code file on the window.')}
            onChange={(e) => setRaw(e.target.value)}
          />
          <div className="rf-desk-options">
            <Segmented
              ariaLabel={t('Kind of text')}
              value={kind}
              onChange={setKind}
              options={[
                { id: 'prose', label: t('Prose') },
                { id: 'code', label: t('Code') },
              ]}
            />
            {kind === 'prose' && (
              <label className="rf-field rf-field-check">
                <input type="checkbox" checked={keepParagraphs} onChange={(e) => setKeepParagraphs(e.target.checked)} />
                <span>{t('Keep paragraphs')}</span>
              </label>
            )}
          </div>
        </div>
        <div className="rf-desk-col">
          <div className="rf-desk-preview-head">
            <span className="rf-desk-label">{t('What you will type')}</span>
            {parts.length > 1 && (
              <span className="rf-desk-parts">
                <button
                  type="button"
                  className="rf-btn rf-btn-ghost rf-desk-part-btn"
                  disabled={safePart === 0}
                  onClick={() => setPartIndex((i) => Math.max(0, i - 1))}
                  aria-label={t('Back')}
                >
                  ‹
                </button>
                <span>
                  {t('Part')} {safePart + 1}/{parts.length}
                </span>
                <button
                  type="button"
                  className="rf-btn rf-btn-ghost rf-desk-part-btn"
                  disabled={safePart >= parts.length - 1}
                  onClick={() => setPartIndex((i) => Math.min(parts.length - 1, i + 1))}
                  aria-label={t('Next')}
                >
                  ›
                </button>
              </span>
            )}
          </div>
          <pre className={`rf-desk-preview${kind === 'code' ? ' is-code' : ''}`}>
            {ready ? activePart : <span className="rf-desk-placeholder">{t('Nothing to type yet.')}</span>}
          </pre>
          <p className="rf-desk-report">
            {cleaned.words} {cleaned.words === 1 ? t('word') : t('words')}
            {cleaned.replaced > 0 &&
              `, ${cleaned.replaced} ${cleaned.replaced === 1 ? t('character replaced') : t('characters replaced')}`}
            {cleaned.removed > 0 && `, ${cleaned.removed} ${t('removed')}`}
            {cleaned.truncated && `, ${t('shortened to the first 24000 characters')}`}
          </p>
          {cleaned.unsupported.length > 0 && (
            <p className="rf-desk-warn">
              {t('Left out because your keyboard cannot type them')}{' '}
              <span className="rf-desk-chars">{cleaned.unsupported.slice(0, 12).join(' ')}</span>
            </p>
          )}
        </div>
      </div>
      <div className="rf-desk-foot">
        <label className="rf-desk-title">
          <span>{t('Name')}</span>
          <input
            type="text"
            value={titleEdited ? title : autoTitle}
            onChange={(e) => {
              setTitle(e.target.value);
              setTitleEdited(true);
            }}
          />
        </label>
        <label className="rf-field rf-field-check">
          <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} />
          <span>{t('Keep it for later')}</span>
        </label>
        <div className="rf-desk-actions">
          <Button onClick={() => use('zen')} disabled={!ready}>
            {t('Type in Zen')}
          </Button>
          <Button onClick={() => use('training')} disabled={!ready}>
            {t('Practise as a lesson')}
          </Button>
          <Button variant="primary" onClick={() => use('flow')} disabled={!ready}>
            {t('Type in Flow')}
          </Button>
        </div>
      </div>
      {saved.length > 0 && (
        <div className="rf-desk-saved">
          <h3>{t('Kept texts')}</h3>
          <ul>
            {saved.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="rf-desk-saved-open"
                  onClick={() => {
                    setRaw(s.text);
                    setFileName(undefined);
                    setKind(s.kind);
                    setTitle(s.title);
                    setTitleEdited(true);
                  }}
                >
                  <b>{s.title}</b>
                  <span>
                    {s.text.split(/\s+/).filter(Boolean).length} {t('words')}
                  </span>
                </button>
                <button
                  type="button"
                  className="rf-desk-saved-remove"
                  onClick={() => textStore().remove(s.id)}
                  aria-label={`${t('Remove')} ${s.title}`}
                >
                  <Icon name="trash" size={15} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Dialog>
  );
}
