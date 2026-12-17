import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { fireEvent } from '@testing-library/dom';
import { useAutoPause } from '../src/hooks/useAutoPause';

function setHidden(value: boolean) {
  Object.defineProperty(document, 'hidden', { value, configurable: true });
}

describe('useAutoPause', () => {
  afterEach(() => {
    setHidden(false);
  });

  it('calls onPause on window blur and when the tab is hidden; not while inactive', () => {
    const onPause = vi.fn();
    const { rerender } = renderHook(
      ({ active }: { active: boolean }) => useAutoPause({ active, onPause }),
      { initialProps: { active: true } },
    );
    fireEvent.blur(window);
    expect(onPause).toHaveBeenCalledTimes(1);

    setHidden(true);
    fireEvent(document, new Event('visibilitychange'));
    expect(onPause).toHaveBeenCalledTimes(2);

    setHidden(false);
    fireEvent(document, new Event('visibilitychange'));
    expect(onPause).toHaveBeenCalledTimes(2); // becoming visible is no reason to pause

    rerender({ active: false });
    fireEvent.blur(window);
    expect(onPause).toHaveBeenCalledTimes(2);
  });

  it('pauses while blocked is true; does not resume by itself when it turns false', () => {
    const onPause = vi.fn();
    const { rerender } = renderHook(
      ({ blocked }: { blocked: boolean }) => useAutoPause({ active: true, blocked, onPause }),
      { initialProps: { blocked: false } },
    );
    expect(onPause).not.toHaveBeenCalled();
    rerender({ blocked: true });
    expect(onPause).toHaveBeenCalledTimes(1);
    rerender({ blocked: false });
    expect(onPause).toHaveBeenCalledTimes(1);
  });

  it('removes the window listeners after unmount', () => {
    const onPause = vi.fn();
    const { unmount } = renderHook(() => useAutoPause({ active: true, onPause }));
    unmount();
    fireEvent.blur(window);
    setHidden(true);
    fireEvent(document, new Event('visibilitychange'));
    expect(onPause).not.toHaveBeenCalled();
  });
});
