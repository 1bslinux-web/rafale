import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { StorageToasts, storageErrorText } from '../src/components/StorageToasts';
import { identityTranslator, translatorFor } from '../src/i18n/i18n';
import { StoreLockedError, StoreSetAsideError } from '../src/storage/errors';

const kept = new StoreSetAsideError('history', 'history.unreadable-1.json');

describe('StorageToasts', () => {
  it('says where the old file is, that a file is locked, or that saving failed', () => {
    expect(storageErrorText(kept, identityTranslator)).toBe(
      'A data file could not be read, so a new one was started. The old file was kept as: history.unreadable-1.json',
    );
    expect(storageErrorText(kept, translatorFor('tr'))).toBe(
      'Bir veri dosyası okunamadı, yenisi başlatıldı. Eski dosya şu adla saklandı: history.unreadable-1.json',
    );
    expect(storageErrorText(new StoreLockedError('history'), identityTranslator)).toBe(
      'A data file could not be opened. Changes to it are not saved until you restart Rafale.',
    );
    expect(storageErrorText(new Error('disk full'), identityTranslator)).toBe(
      'Could not save your data. Check that the app can write to its folder.',
    );
  });

  it('shows each message once and dismisses all errors behind it', () => {
    const onDismiss = vi.fn();
    const errors = [new Error('a'), kept, new Error('b')];
    render(<StorageToasts errors={errors} onDismiss={onDismiss} t={identityTranslator} />);
    expect(screen.getAllByRole('alert')).toHaveLength(2);
    fireEvent.click(screen.getAllByRole('button', { name: 'Close' })[0]!);
    expect(onDismiss).toHaveBeenCalledWith([errors[0], errors[2]]);
  });
});
