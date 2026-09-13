// Rendered-flow component tests for the /history screen (WINDOWS.md #9, #10).
// The PocketBase layer is mocked at the src/api/ seam; components are wrapped in
// the app's real providers. No implementation file is modified.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Entry } from '../api/types';
import type { Child, Parent } from '../api/types';
import type { EntryPatch } from '../schemas/entry';

const h = vi.hoisted(() => ({
  store: { entries: [] as Entry[] },
  listEntries: vi.fn(),
  createEntry: vi.fn(),
  updateEntry: vi.fn(),
  deleteEntry: vi.fn(),
  listChildren: vi.fn(),
  listParents: vi.fn(),
}));

vi.mock('../api/entries', () => ({
  listEntries: h.listEntries,
  createEntry: h.createEntry,
  updateEntry: h.updateEntry,
  deleteEntry: h.deleteEntry,
}));

vi.mock('../api/children', () => ({
  listChildren: h.listChildren,
  createChild: vi.fn(),
  updateChild: vi.fn(),
  archiveChild: vi.fn(),
  restoreChild: vi.fn(),
}));

vi.mock('../api/config', () => ({
  listParents: h.listParents,
  getYearConfig: vi.fn(),
  listYearConfigs: vi.fn(() => Promise.resolve([])),
}));

import { todayYmd } from '../api/dates';
import { formatDateRange } from '../lib/entryDisplay';
import { History } from './History';
import { Log } from './Log';

const DOT = '·';
const CUR = todayYmd().slice(0, 4);
const PREV = String(Number(CUR) - 1);

const CHILDREN: Child[] = [
  {
    id: 'c1',
    name: 'Mila',
    birthDate: null,
    archivedAt: null,
    createdAt: '2026-01-01 00:00:00.000Z',
    updatedAt: '2026-01-01 00:00:00.000Z',
  },
  {
    id: 'c2',
    name: 'Ben',
    birthDate: null,
    archivedAt: null,
    createdAt: '2026-01-01 00:00:00.000Z',
    updatedAt: '2026-01-01 00:00:00.000Z',
  },
];

const PARENTS: Parent[] = [
  { id: 'p1', displayName: 'Mum' },
  { id: 'p2', displayName: 'Dad' },
];

// The offline mutation gate (PWA-03). Stub the connectivity signal and
// dispatch the real browser event so useOnlineStatus() picks it up, mirroring
// the convention already established in useOnlineStatus.test.ts.
function setOnline(value: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => value });
  window.dispatchEvent(new Event(value ? 'online' : 'offline'));
}

function makeEntry(over: Partial<Entry> = {}): Entry {
  return {
    id: 'e1',
    childId: 'c1',
    parentId: 'p1',
    startDate: `${CUR}-05-10`,
    endDate: `${CUR}-05-10`,
    noteStatus: 'pending',
    submissionStatus: 'not_submitted',
    comment: null,
    createdAt: '2026-01-01 00:00:00.000Z',
    updatedAt: '2026-01-01 00:00:00.000Z',
    ...over,
  };
}

function renderApp(initialEntries: string[]) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={initialEntries}>
        <nav>
          <Link to="/log">nav-log</Link>
        </nav>
        <Routes>
          <Route path="/log" element={<Log />} />
          <Route path="/history" element={<History />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  h.store.entries = [];
  for (const fn of [
    h.listEntries,
    h.createEntry,
    h.updateEntry,
    h.deleteEntry,
    h.listChildren,
    h.listParents,
  ]) {
    fn.mockReset();
  }
  h.listParents.mockResolvedValue(PARENTS);
  h.listChildren.mockResolvedValue(CHILDREN);
  h.listEntries.mockImplementation(async () => h.store.entries.map((e) => ({ ...e })));
  h.updateEntry.mockImplementation(async (id: string, patch: EntryPatch) => {
    const idx = h.store.entries.findIndex((e) => e.id === id);
    const updated = { ...h.store.entries[idx] };
    if (patch.noteStatus !== undefined) updated.noteStatus = patch.noteStatus;
    if (patch.submissionStatus !== undefined) {
      updated.submissionStatus = patch.submissionStatus;
    }
    h.store.entries[idx] = updated;
    return updated;
  });
});

afterEach(() => {
  setOnline(true);
});

describe('WINDOWS #9 — History filters and empty states', () => {
  it('shows the never-logged empty state with its primary button when there are no episodes', async () => {
    renderApp(['/history']);

    expect(await screen.findByText('No sick days yet')).toBeInTheDocument();
    expect(
      screen.getByText(/When you log a sick day it shows up here, newest first\./),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log sick day' })).toBeInTheDocument();
  });

  it('narrows by child, parent and year in turn, stays newest-first, and clears back', async () => {
    const user = userEvent.setup();
    const a1 = makeEntry({ id: 'a1', childId: 'c1', parentId: 'p1', startDate: `${CUR}-05-10`, endDate: `${CUR}-05-10` });
    const a2 = makeEntry({ id: 'a2', childId: 'c2', parentId: 'p2', startDate: `${CUR}-03-01`, endDate: `${CUR}-03-03` });
    const a3 = makeEntry({ id: 'a3', childId: 'c1', parentId: 'p2', startDate: `${PREV}-12-15`, endDate: `${PREV}-12-15` });
    h.store.entries = [a1, a2, a3];

    renderApp(['/history']);

    const rangeA1 = formatDateRange(a1.startDate, a1.endDate);
    const rangeA2 = formatDateRange(a2.startDate, a2.endDate);
    const rangeA3 = formatDateRange(a3.startDate, a3.endDate);

    // Default: current year, all children, all parents — a1 then a2, a3 hidden.
    let rows = await screen.findAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent(`Mila ${DOT} ${rangeA1}`);
    expect(rows[1]).toHaveTextContent(`Ben ${DOT} ${rangeA2}`);

    // Child = Mila.
    await user.selectOptions(screen.getByRole('combobox', { name: 'Child' }), 'c1');
    rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent(`Mila ${DOT} ${rangeA1}`);

    // Reset child, Parent = Dad.
    await user.selectOptions(screen.getByRole('combobox', { name: 'Child' }), 'all');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Parent' }), 'p2');
    rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent(`Ben ${DOT} ${rangeA2}`);

    // Reset parent, Year = previous.
    await user.selectOptions(screen.getByRole('combobox', { name: 'Parent' }), 'all');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Year' }), PREV);
    rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toHaveTextContent(`Mila ${DOT} ${rangeA3}`);

    // No-match filter set.
    await user.selectOptions(screen.getByRole('combobox', { name: 'Child' }), 'c2');
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    expect(screen.getByText('No sick days match these filters.')).toBeInTheDocument();

    // Clear filters resets to current year / all / all.
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent(`Mila ${DOT} ${rangeA1}`);
    expect(rows[1]).toHaveTextContent(`Ben ${DOT} ${rangeA2}`);
  });
});

describe('WINDOWS #10 — inline status write reverts on failure', () => {
  it('reverts the radio and the row badge and shows the failure copy with the sheet still open', async () => {
    const user = userEvent.setup();
    h.updateEntry.mockRejectedValue(new Error('network down'));
    h.store.entries = [
      makeEntry({
        id: 'a1',
        childId: 'c1',
        parentId: 'p1',
        noteStatus: 'pending',
        submissionStatus: 'not_submitted',
      }),
    ];

    renderApp(['/history']);

    const range = formatDateRange(`${CUR}-05-10`, `${CUR}-05-10`);
    const row = (await screen.findAllByRole('listitem'))[0];
    expect(within(row).getByText('Note pending')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: `Update status for Mila, ${range}` }),
    );
    await screen.findByText('Update status');

    await user.click(screen.getByRole('radio', { name: 'Received' }));

    await screen.findByText(
      "Couldn't update the status. Check your connection and try again.",
    );
    // Sheet stays open.
    expect(screen.getByText('Update status')).toBeInTheDocument();
    // Radio reverted to last saved value.
    await waitFor(() =>
      expect(screen.getByRole('radio', { name: 'Pending' })).toBeChecked(),
    );
    expect(screen.getByRole('radio', { name: 'Received' })).not.toBeChecked();
    // Row badge reverted.
    expect(within(row).getByText('Note pending')).toBeInTheDocument();
  });
});

describe('PWA-03 — offline mutation gate on /history StatusSheet', () => {
  const OFFLINE_GATE_TEXT = "You're offline — connect to make changes.";

  it('disables the status options and shows the gate copy once while offline', async () => {
    setOnline(false);
    const user = userEvent.setup();
    h.store.entries = [makeEntry({ id: 'a1' })];
    renderApp(['/history']);

    const range = formatDateRange(`${CUR}-05-10`, `${CUR}-05-10`);
    await user.click(
      await screen.findByRole('button', { name: `Update status for Mila, ${range}` }),
    );
    await screen.findByText('Update status');

    expect(screen.getByRole('radio', { name: 'Received' })).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Pending' })).toBeDisabled();
    expect(screen.getAllByText(OFFLINE_GATE_TEXT)).toHaveLength(1);
  });

  it('calls no API mock and leaves the selection untouched when a disabled status option is clicked while offline', async () => {
    setOnline(false);
    const user = userEvent.setup();
    h.store.entries = [makeEntry({ id: 'a1' })];
    renderApp(['/history']);

    const range = formatDateRange(`${CUR}-05-10`, `${CUR}-05-10`);
    await user.click(
      await screen.findByRole('button', { name: `Update status for Mila, ${range}` }),
    );
    await screen.findByText('Update status');

    fireEvent.click(screen.getByRole('radio', { name: 'Received' }));
    // A disabled control blocks the click atomically (no state flip, no
    // mutation) — asserting the selection never moved is race-free, unlike
    // asserting on the mock alone (its own call may be scheduled a tick
    // later by React Query).
    expect(screen.getByRole('radio', { name: 'Pending' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Received' })).not.toBeChecked();
    expect(h.updateEntry).not.toHaveBeenCalled();
  });

  it('enables the status options and hides the gate copy while online', async () => {
    const user = userEvent.setup();
    h.store.entries = [makeEntry({ id: 'a1' })];
    renderApp(['/history']);

    const range = formatDateRange(`${CUR}-05-10`, `${CUR}-05-10`);
    await user.click(
      await screen.findByRole('button', { name: `Update status for Mila, ${range}` }),
    );
    await screen.findByText('Update status');

    expect(screen.getByRole('radio', { name: 'Received' })).not.toBeDisabled();
    expect(screen.queryByText(OFFLINE_GATE_TEXT)).not.toBeInTheDocument();
  });

  it('still allows navigating away from History while offline', async () => {
    setOnline(false);
    const user = userEvent.setup();
    renderApp(['/history']);

    await user.click(await screen.findByRole('link', { name: 'nav-log' }));
    expect(await screen.findByRole('heading', { name: 'Log a sick day' })).toBeInTheDocument();
  });
});
