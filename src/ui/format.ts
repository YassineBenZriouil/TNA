import type { Note } from '../types/note.js';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const;

/** The wall clock, for display formatting only. Tests and screenshots pass a fixed one. */
export function systemNow(): Date {
  return new Date();
}

/** Display title: notes may have an empty title. */
export function noteTitle(note: Note): string {
  return note.title.trim() === '' ? '(NO TITLE)' : note.title;
}

function shortDate(date: Date, now: Date): string {
  const day = `${MONTHS[date.getMonth()] ?? ''} ${String(date.getDate()).padStart(2, '0')}`;
  return date.getFullYear() === now.getFullYear() ? day : `${day} ${String(date.getFullYear()).slice(2)}`;
}

/** Compact relative time for the sidebar: `NOW`, `5M`, `3H`, `2D`, then `DEC 01`. */
export function relativeTime(iso: string, now: Date): string {
  const date = new Date(iso);
  const ms = now.getTime() - date.getTime();
  if (Number.isNaN(ms)) return '';
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return 'NOW';
  if (minutes < 60) return `${minutes}M`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}H`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}D`;
  return shortDate(date, now);
}

/** Full stamp for the note pane: `DEC 01 14:05`. */
export function stamp(iso: string, now: Date): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  return `${shortDate(date, now)} ${time}`;
}
