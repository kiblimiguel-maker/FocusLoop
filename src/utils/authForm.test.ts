import { describe, expect, it } from 'vitest';
import { firstProblem, formProgress } from './authForm';

const full = { email: 'du@example.com', password: 'geheim123', confirm: 'geheim123' };

describe('authForm', () => {
  it('erreicht 100 nur mit gültigen Angaben', () => {
    expect(formProgress('login', full)).toBe(100);
    expect(formProgress('register', full)).toBe(100);
    expect(formProgress('login', { ...full, email: 'du@example' })).toBeLessThan(100);
    expect(formProgress('login', { ...full, password: 'geheim1' })).toBeLessThan(100);
    expect(formProgress('login', { email: '', password: '', confirm: '' })).toBe(0);
  });

  it('nennt das erste Feld, das noch fehlt', () => {
    expect(firstProblem('login', { ...full, email: '' })?.field).toBe('email');
    expect(firstProblem('register', { ...full, confirm: 'anders' })?.field).toBe('confirm');
    expect(firstProblem('register', { ...full, confirm: 'geheim123x' })?.field).toBe('confirm');
    expect(firstProblem('login', { ...full, confirm: '' })).toBeNull();
    expect(firstProblem('reset', { ...full, password: '' })).toBeNull();
  });
});
