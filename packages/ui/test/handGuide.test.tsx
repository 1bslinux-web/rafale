import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { HandGuide } from '../src/components/HandGuide';

describe('HandGuide multi-finger highlight', () => {
  it('renders one active tip for the single-hand props', () => {
    const { container } = render(<HandGuide activeHand="L" activeFinger={3} />);
    expect(container.querySelectorAll('.rf-hand-tip-active')).toHaveLength(1);
  });

  it('renders both hands simultaneously through activeTips', () => {
    const { container } = render(
      <HandGuide
        activeTips={[
          { hand: 'L', finger: 3 },
          { hand: 'R', finger: 4 },
        ]}
      />,
    );
    expect(container.querySelectorAll('.rf-hand-tip-active')).toHaveLength(2);
  });

  it('renders no highlight without active props', () => {
    const { container } = render(<HandGuide />);
    expect(container.querySelectorAll('.rf-hand-tip-active')).toHaveLength(0);
  });

  it('places the left thumb tip on the visible thumb outline and highlights it', () => {
    const { container } = render(<HandGuide activeTips={[{ hand: 'L', finger: 4 }]} />);
    const active = container.querySelector('.rf-hand-tip-active')!;
    expect(Number(active.getAttribute('cy'))).toBeGreaterThan(190);
    expect(Number(active.getAttribute('cx'))).toBeGreaterThan(285);
    expect(active.getAttribute('data-hand')).toBe('L');
    expect(active.getAttribute('data-finger')).toBe('4');
    expect(container.querySelectorAll('.rf-hand-tip-halo')).toHaveLength(1);
    expect(Number(active.getAttribute('r'))).toBeGreaterThanOrEqual(8);
    // The visible left thumb outline is drawn and highlighted only when the left thumb is the target.
    expect(container.querySelector('.rf-hand-thumb.is-active')).not.toBeNull();
  });

  it('does not show the added left-thumb outline for other fingers or when idle', () => {
    const { container, rerender } = render(<HandGuide />);
    expect(container.querySelector('.rf-hand-thumb')).toBeNull();
    rerender(<HandGuide activeTips={[{ hand: 'L', finger: 2 }]} />);
    expect(container.querySelector('.rf-hand-thumb')).toBeNull();
    rerender(<HandGuide activeTips={[{ hand: 'R', finger: 4 }]} />);
    expect(container.querySelector('.rf-hand-thumb')).toBeNull();
    // the right thumb is already a visible part of the drawing; there is no separate left outline
    expect(container.querySelector('circle.rf-hand-tip-active')?.getAttribute('data-hand')).toBe('R');
  });

  it('centres the four finger tips on the silhouette caps and the right thumb', () => {
    const { container } = render(
      <HandGuide
        activeTips={[
          { hand: 'L', finger: 3 },
          { hand: 'R', finger: 3 },
        ]}
      />,
    );
    const [leftIndex, rightIndex] = Array.from(container.querySelectorAll('.rf-hand-tip-active'));
    expect(Number(leftIndex!.getAttribute('cx'))).toBeGreaterThan(255);
    expect(Number(leftIndex!.getAttribute('cx'))).toBeLessThan(270);
    expect(Number(leftIndex!.getAttribute('cy'))).toBeGreaterThan(152);
    expect(Number(rightIndex!.getAttribute('cx'))).toBeCloseTo(353.3, 1);
    expect(Number(rightIndex!.getAttribute('cy'))).toBeCloseTo(152.8, 1);
    expect(container.querySelector('.rf-hand-thumb.is-active')).toBeNull();
  });
});
