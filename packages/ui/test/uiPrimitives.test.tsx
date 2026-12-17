import { describe, expect, it, vi } from 'vitest';
import { useRef, useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { Dialog } from '../src/components/ui/Dialog';
import { Icon } from '../src/components/ui/Icon';
import { Button } from '../src/components/ui/Button';
import { Kbd } from '../src/components/ui/Kbd';
import { Segmented } from '../src/components/ui/Segmented';

describe('Button / Kbd / Segmented', () => {
  it('Button: variant class, click, aria-hidden kbd hint and ref', () => {
    const onClick = vi.fn();
    const ref = { current: null as HTMLButtonElement | null };
    render(
      <Button ref={ref} variant="primary" kbd="Enter" onClick={onClick}>
        Sonraki
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'Sonraki' });
    expect(btn.className).toContain('rf-btn-primary');
    expect(btn.getAttribute('type')).toBe('button');
    const hint = btn.querySelector('kbd.rf-kbd')!;
    expect(hint.textContent).toBe('Enter');
    expect(hint.getAttribute('aria-hidden')).toBe('true');
    expect(ref.current).toBe(btn);
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('Kbd carries content and class when used directly', () => {
    const { container } = render(<Kbd className="x">R</Kbd>);
    const el = container.querySelector('kbd.rf-kbd.x')!;
    expect(el.textContent).toBe('R');
  });

  it('Segmented: aria-pressed and change; ariaLabel names the group', () => {
    const onChange = vi.fn();
    render(
      <Segmented
        ariaLabel="Mod"
        value="training"
        onChange={onChange}
        options={[
          { id: 'training', label: 'Training' },
          { id: 'flow', label: 'Flow' },
        ]}
      />,
    );
    const group = screen.getByRole('group', { name: 'Mod' });
    const flow = screen.getByRole('button', { name: 'Flow' });
    expect(screen.getByRole('button', { name: 'Training' }).getAttribute('aria-pressed')).toBe('true');
    expect(flow.getAttribute('aria-pressed')).toBe('false');
    expect(group.contains(flow)).toBe(true);
    fireEvent.click(flow);
    expect(onChange).toHaveBeenCalledWith('flow');
  });
});

describe('Icon', () => {
  it('renders inline SVG; aria-hidden when decorative, role=img + aria-label when named', () => {
    const { container, rerender } = render(<Icon name="settings" />);
    const svg = container.querySelector('svg.rf-icon')!;
    expect(svg).toBeTruthy();
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.querySelector('path, line, circle, polyline, rect')).toBeTruthy();

    rerender(<Icon name="keyboard" label="Klavye" />);
    const labeled = container.querySelector('svg.rf-icon')!;
    expect(labeled.getAttribute('role')).toBe('img');
    expect(labeled.getAttribute('aria-label')).toBe('Klavye');
    expect(labeled.getAttribute('aria-hidden')).toBeNull();
  });
});

describe('Dialog', () => {
  function Harness() {
    const [open, setOpen] = useState(false);
    const triggerRef = useRef<HTMLButtonElement>(null);
    return (
      <>
        <button ref={triggerRef} type="button" onClick={() => setOpen(true)}>
          Open
        </button>
        <Dialog open={open} onClose={() => setOpen(false)} ariaLabel="Test dialog">
          <input aria-label="ilk" />
          <button type="button">orta</button>
          <button type="button" onClick={() => setOpen(false)}>
            kapat
          </button>
        </Dialog>
      </>
    );
  }

  it('when open: role=dialog + aria-modal; Escape closes; an inside click does not', () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <Dialog open onClose={onClose} ariaLabel="Ayarlar" className="rf-drawer">
        <button type="button">Inner button</button>
      </Dialog>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Ayarlar' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    fireEvent.click(screen.getByText('Inner button'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    // a click on the overlay closes
    fireEvent.click(document.querySelector('.rf-dialog-overlay')!);
    expect(onClose).toHaveBeenCalledTimes(2);
    rerender(<Dialog open={false} onClose={onClose} ariaLabel="Ayarlar"><span /></Dialog>);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Tab keeps focus inside the dialog and it returns to the trigger on close', () => {
    render(<Harness />);
    const trigger = screen.getByText('Open');
    trigger.focus();
    fireEvent.click(trigger);
    const first = screen.getByLabelText('ilk') as HTMLInputElement;
    const last = screen.getByText('kapat') as HTMLButtonElement;
    // The first focusable element is chosen on open.
    expect(document.activeElement).toBe(first);
    // Shift+Tab wraps from the first element to the last.
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
    // Tab wraps from the last element to the first.
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(document.activeElement).toBe(first);
    // On Escape, focus returns to the trigger.
    fireEvent.keyDown(first, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it('typing keys do not leak to the shell listeners (stopPropagation)', () => {
    const leaked = vi.fn();
    window.addEventListener('keydown', leaked);
    render(
      <Dialog open onClose={() => {}} ariaLabel="Test">
        <input aria-label="kutu" />
      </Dialog>,
    );
    const input = screen.getByLabelText('kutu');
    input.focus();
    fireEvent.keyDown(input, { key: 'a' });
    // The React synthetic event does not bubble to window.
    expect(leaked).not.toHaveBeenCalled();
    window.removeEventListener('keydown', leaked);
  });
});
