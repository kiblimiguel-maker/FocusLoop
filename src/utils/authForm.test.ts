import { describe, expect, it } from 'vitest';
import { domainSuggestions, firstProblem, formProgress, guideText, passwordStatus, withDomain } from './authForm';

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

  it('führt Schritt für Schritt durch das Formular', () => {
    expect(guideText('login', { email: '', password: '', confirm: '' })).toBeNull();
    expect(guideText('login', { ...full, password: '' })).toMatch(/Passwort/);
    expect(guideText('register', { ...full, confirm: '' })).toMatch(/wiederholen/);
    expect(guideText('register', full)).toMatch(/Ring geschlossen/);
  });

  it('zeigt den Stand beim neuen Passwort', () => {
    expect(passwordStatus('password', { ...full, password: 'gehei' })).toBe('Noch 3 Zeichen');
    expect(passwordStatus('password', full)).toBeNull();
    expect(passwordStatus('confirm', { ...full, confirm: 'geh' })).toBeNull();
    expect(passwordStatus('confirm', { ...full, confirm: 'gex' })).toBe('Weicht ab');
  });

  it('schlägt Mail-Anbieter vor und erkennt Tippfehler', () => {
    expect(domainSuggestions('du')).toEqual([]);
    expect(domainSuggestions('du@')).toEqual(['gmail.com', 'icloud.com']);
    expect(domainSuggestions('du@ic')).toEqual(['icloud.com']);
    for (const slip of ['gmial.com', 'gmail.con', 'gmal.com', 'gmaill.com']) {
      expect(domainSuggestions(`du@${slip}`)).toContain('gmail.com');
    }
    for (const fine of ['gmail.com', 'mail.com', 'example.com', 'firma.ch']) {
      expect(domainSuggestions(`du@${fine}`)).toEqual([]);
    }
    expect(withDomain('Du@gmial.com', 'gmail.com')).toBe('Du@gmail.com');
  });
});
