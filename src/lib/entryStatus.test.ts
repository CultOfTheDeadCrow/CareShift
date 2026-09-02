import { describe, expect, it } from 'vitest';

import {
  NOTE_STATUS_VALUES,
  SUBMISSION_STATUS_VALUES,
} from '../schemas/entry';
import { NOTE_OPTIONS, SUBMISSION_OPTIONS, statusTone } from './entryStatus';

describe('NOTE_OPTIONS / SUBMISSION_OPTIONS', () => {
  it('each list has exactly three entries', () => {
    expect(NOTE_OPTIONS).toHaveLength(3);
    expect(SUBMISSION_OPTIONS).toHaveLength(3);
  });

  it('values, in order, match the schema enum members (UI-SPEC order)', () => {
    expect(NOTE_OPTIONS.map((o) => o.value)).toEqual([...NOTE_STATUS_VALUES]);
    expect(SUBMISSION_OPTIONS.map((o) => o.value)).toEqual([
      ...SUBMISSION_STATUS_VALUES,
    ]);
  });

  it('renders the note options in the order Not needed · Pending · Received', () => {
    expect(NOTE_OPTIONS.map((o) => o.label)).toEqual([
      'Not needed',
      'Pending',
      'Received',
    ]);
  });

  it('renders the submission options in the order Not submitted · Submitted · Reimbursed', () => {
    expect(SUBMISSION_OPTIONS.map((o) => o.label)).toEqual([
      'Not submitted',
      'Submitted',
      'Reimbursed',
    ]);
  });

  it('carries the verbatim UI-SPEC badge labels', () => {
    expect(NOTE_OPTIONS.map((o) => o.badgeLabel)).toEqual([
      'No note needed',
      'Note pending',
      'Note received',
    ]);
    expect(SUBMISSION_OPTIONS.map((o) => o.badgeLabel)).toEqual([
      'Not submitted',
      'Submitted',
      'Reimbursed',
    ]);
  });
});

describe('statusTone — three-state colour mapping (UI-SPEC Color)', () => {
  it('maps the attention values (pending note, not-submitted submission)', () => {
    expect(statusTone('pending')).toBe('attention');
    expect(statusTone('not_submitted')).toBe('attention');
  });

  it('maps the done values (received note, reimbursed submission)', () => {
    expect(statusTone('received')).toBe('done');
    expect(statusTone('reimbursed')).toBe('done');
  });

  it('maps the muted values (not-needed note, submitted submission)', () => {
    expect(statusTone('not_needed')).toBe('muted');
    expect(statusTone('submitted')).toBe('muted');
  });
});
