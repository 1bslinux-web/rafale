import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { LogicalLayout } from '@rafale/core';
import { CopyDesk } from '../src/components/CopyDesk';
import { identityTranslator as t } from '../src/i18n/i18n';

const keys = Object.fromEntries([...'abcd'].map((ch) => [`Key${ch.toUpperCase()}`, { normal: ch }]));
const layout: LogicalLayout = {
  id: 'test',
  language: 'en',
  languageLabel: 'Test',
  name: 'Test',
  fingerprint: {},
  keys: { ...keys, Space: { normal: ' ' } },
  deadKeys: {},
};

describe('CopyDesk', () => {
  it('hands over the kind of text, so code is typed position by position', () => {
    const onUse = vi.fn();
    render(<CopyDesk open source={{ text: 'ab cd' }} layout={layout} t={t} onClose={vi.fn()} onUse={onUse} />);
    fireEvent.click(screen.getByRole('button', { name: 'Type in Flow' }));
    expect(onUse).toHaveBeenLastCalledWith('flow', expect.objectContaining({ text: 'ab cd', kind: 'prose' }));
    fireEvent.click(screen.getByText('Code'));
    fireEvent.click(screen.getByRole('button', { name: 'Type in Flow' }));
    expect(onUse).toHaveBeenLastCalledWith('flow', expect.objectContaining({ text: 'ab cd', kind: 'code' }));
  });
});
