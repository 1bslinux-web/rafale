import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { UpdatePanel } from '../src/components/UpdatePanel';
import type { UpdateInfo, UpdatePanelProps } from '../src/components/UpdatePanel';
import { identityTranslator as t } from '../src/i18n/i18n';

function setup(overrides: Partial<UpdatePanelProps> = {}) {
  const check = vi.fn<UpdatePanelProps['check']>().mockResolvedValue(null);
  const install = vi.fn<UpdatePanelProps['install']>(async (_info, onProgress) => {
    onProgress(0.5);
    onProgress(1);
  });
  const restart = vi.fn<UpdatePanelProps['restart']>().mockResolvedValue(undefined);
  render(<UpdatePanel currentVersion="0.2.0" check={check} install={install} restart={restart} t={t} {...overrides} />);
  return { check, install, restart };
}

describe('UpdatePanel', () => {
  it('shows the current version and reports when the app is up to date', async () => {
    setup();
    expect(screen.getByText(/Version/).textContent).toContain('0.2.0');
    expect(screen.getByText('Your history and settings are kept when updating.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
    expect(await screen.findByText('You are up to date')).toBeTruthy();
  });

  it('offers an available update, installs it with progress, then restarts', async () => {
    const info: UpdateInfo = { version: '0.2.1' };
    const { check, install, restart } = setup();
    check.mockResolvedValue(info);
    fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
    expect(await screen.findByText(/Update available/)).toBeTruthy();
    expect(screen.getByText(/0\.2\.1/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Download and install' }));
    expect(await screen.findByRole('button', { name: 'Restart' })).toBeTruthy();
    expect(install).toHaveBeenCalledWith(info, expect.any(Function));
    fireEvent.click(screen.getByRole('button', { name: 'Restart' }));
    await waitFor(() => expect(restart).toHaveBeenCalledTimes(1));
  });

  it('shows the download progress while installing', async () => {
    let finish: () => void = () => {};
    const { check, install } = setup();
    check.mockResolvedValue({ version: '0.2.1' });
    install.mockImplementation(
      (_info, onProgress) =>
        new Promise<void>((resolve) => {
          onProgress(0.42);
          finish = resolve;
        }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Download and install' }));
    expect(await screen.findByText(/Downloading…/)).toBeTruthy();
    expect(screen.getByText(/42%/)).toBeTruthy();
    finish();
    expect(await screen.findByRole('button', { name: 'Restart' })).toBeTruthy();
  });

  it('reports a failed check and lets the user try again', async () => {
    const { check } = setup();
    check.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(null);
    fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
    expect(await screen.findByText('Could not check for updates.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
    expect(await screen.findByText('You are up to date')).toBeTruthy();
  });

  it('reports a failed install and offers to check again', async () => {
    const { check, install } = setup();
    check.mockResolvedValue({ version: '0.2.1' });
    install.mockRejectedValueOnce(new Error('network'));
    fireEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Download and install' }));
    expect(await screen.findByText('Update failed. Check your connection and try again.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Check for updates' })).toBeTruthy();
  });
});
