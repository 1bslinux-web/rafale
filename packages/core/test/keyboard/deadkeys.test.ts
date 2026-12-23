import { describe, expect, it } from 'vitest';
import { DeadKeyMachine } from '../../src/keyboard/deadkeys';
import { fixtureLayout } from './fixture';

function press(code: string, shift = false, altGr = false) {
  return { code, shift, altGr };
}

describe('DeadKeyMachine', () => {
  it('starts idle and emits dead + pending when a dead key is pressed', () => {
    const machine = new DeadKeyMachine(fixtureLayout);
    expect(machine.pending).toBeNull();
    expect(machine.handle(press('BracketLeft'))).toEqual({ type: 'dead', dead: '^' });
    expect(machine.pending).toBe('^');
  });

  it('composes the next character and clears the pending dead key', () => {
    const machine = new DeadKeyMachine(fixtureLayout);
    machine.handle(press('BracketLeft'));
    expect(machine.handle(press('KeyE'))).toEqual({ type: 'char', char: 'ê' });
    expect(machine.pending).toBeNull();
  });

  it('composes shifted base characters', () => {
    const machine = new DeadKeyMachine(fixtureLayout);
    machine.handle(press('BracketLeft'));
    expect(machine.handle(press('KeyE', true))).toEqual({ type: 'char', char: 'Ê' });
    expect(machine.pending).toBeNull();
  });

  it('returns the base character unchanged when composition does not exist', () => {
    const machine = new DeadKeyMachine(fixtureLayout);
    machine.handle(press('BracketLeft'));
    expect(machine.handle(press('KeyQ'))).toEqual({ type: 'char', char: 'q' });
    expect(machine.pending).toBeNull();
  });

  it('replaces the pending dead key when another dead key is pressed', () => {
    const machine = new DeadKeyMachine(fixtureLayout);
    machine.handle(press('BracketLeft'));
    expect(machine.handle(press('BracketLeft', true))).toEqual({ type: 'dead', dead: '¨' });
    expect(machine.pending).toBe('¨');
    expect(machine.handle(press('KeyA'))).toEqual({ type: 'char', char: 'ä' });
  });

  it('composes a pending dead key with a second dead key when the table defines it', () => {
    const layout = {
      ...fixtureLayout,
      deadKeys: {
        ...fixtureLayout.deadKeys,
        '^': { ...fixtureLayout.deadKeys['^'], '^': '^' },
      },
    };
    const machine = new DeadKeyMachine(layout);
    expect(machine.handle(press('BracketLeft'))).toEqual({ type: 'dead', dead: '^' });
    expect(machine.handle(press('BracketLeft'))).toEqual({ type: 'char', char: '^' });
    expect(machine.pending).toBeNull();
  });

  it('keeps the pending dead key across modifier-only or unknown keys', () => {
    const machine = new DeadKeyMachine(fixtureLayout);
    machine.handle(press('BracketLeft'));
    expect(machine.handle(press('ShiftLeft'))).toEqual({ type: 'none' });
    expect(machine.pending).toBe('^');
    expect(machine.handle(press('UnknownKey'))).toEqual({ type: 'none' });
    expect(machine.pending).toBe('^');
    expect(machine.handle(press('KeyE'))).toEqual({ type: 'char', char: 'ê' });
  });

  it('resets pending on demand', () => {
    const machine = new DeadKeyMachine(fixtureLayout);
    machine.handle(press('BracketLeft'));
    machine.reset();
    expect(machine.pending).toBeNull();
    expect(machine.handle(press('KeyE'))).toEqual({ type: 'char', char: 'e' });
  });

  it('passes normal characters through when nothing is pending', () => {
    const machine = new DeadKeyMachine(fixtureLayout);
    expect(machine.handle(press('KeyE'))).toEqual({ type: 'char', char: 'e' });
    expect(machine.handle(press('ShiftLeft'))).toEqual({ type: 'none' });
  });
});
