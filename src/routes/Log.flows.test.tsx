// Rendered-flow component tests for the /log screen (WINDOWS.md #5, #6, #7, #8,
// #11). The PocketBase layer is mocked at the src/api/ seam; components are
// wrapped in the app's real providers (a test QueryClient + MemoryRouter). No
// implementation file is modified.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Entry } from '../api/types';
import type { Child, Parent } from '../api/types';
import type { EntryInput, EntryPatch } from '../schemas/entry';

const h = vi.hoisted(() => ({
  store: { entries: [] as Entry[] },
  listEntries: vi.fn(),
  createEntry: vi.fn(),
  updateEntry: vi.fn(),
  deleteEntry: vi.fn(),
  listChildren: vi.fn(),
  listParents: vi.fn(),
  listYearConfigs: vi.fn(),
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
  listYearConfigs: h.listYearConfigs,
}));

import { todayYmd } from '../api/dates';
import type { YearConfig } from '../api/types';
import { formatDateRange } from '../lib/entryDisplay';
import { setLastUsed } from '../platform/prefs';
import { History } from './History';
import { Log } from './Log';
import { Overview } from './Overview';

// A 2026 config row (per-child 15, per-parent cap 35) used by the over-limit
// gate cases below — the WINDOWS #5-#11 cases above don't need a real row, so
// they get an empty list (an unconfigured year never fires the over-limit
// gate, D-11).
const YEAR_CONFIGS_2026: YearConfig[] = [
  { id: 'yc2026', year: 2026, perChildLimit: 15, perParentCap: 35 },
];

const DOT = '·';

// The offline mutation gate (PWA-03). Stub the connectivity signal and
// dispatch the real browser event so useOnlineStatus() picks it up, mirroring
// the convention already established in useOnlineStatus.test.ts.
function setOnline(value: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => value });
  act(() => {
    window.dispatchEvent(new Event(value ? 'online' : 'offline'));
  });
}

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

function makeEntry(over: Partial<Entry> = {}): Entry {
  return {
    id: 'e1',
    childId: 'c1',
    parentId: 'p1',
    startDate: '2026-03-04',
    endDate: '2026-03-04',
    noteStatus: 'pending',
    submissionStatus: 'not_submitted',
    comment: null,
    createdAt: '2026-01-01 00:00:00.000Z',
    updatedAt: '2026-01-01 00:00:00.000Z',
    ...over,
  };
}

function Loc() {
  const loc = useLocation();
  return <div data-testid="loc">{loc.pathname + loc.search}</div>;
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
        <Loc />
        <nav>
          <Link to="/">nav-overview</Link>
          <Link to="/log">nav-log</Link>
          <Link to="/history">nav-history</Link>
        </nav>
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/log" element={<Log />} />
          <Route path="/history" element={<History />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  h.store.entries = [];
  for (const fn of [
    h.listEntries,
    h.createEntry,
    h.updateEntry,
    h.deleteEntry,
    h.listChildren,
    h.listParents,
    h.listYearConfigs,
  ]) {
    fn.mockReset();
  }
  h.listParents.mockResolvedValue(PARENTS);
  h.listChildren.mockResolvedValue(CHILDREN);
  h.listYearConfigs.mockResolvedValue([]);
  h.listEntries.mockImplementation(async () => h.store.entries.map((e) => ({ ...e })));
  h.deleteEntry.mockResolvedValue(undefined);
  h.createEntry.mockImplementation(async (input: EntryInput) => {
    const created = makeEntry({
      id: 'new1',
      childId: input.childId,
      parentId: input.parentId,
      startDate: input.startDate,
      endDate: input.endDate ?? input.startDate,
      comment: input.comment ?? null,
    });
    h.store.entries = [created, ...h.store.entries];
    return created;
  });
  h.updateEntry.mockImplementation(async (id: string, patch: EntryPatch) => {
    const idx = h.store.entries.findIndex((e) => e.id === id);
    const updated = { ...h.store.entries[idx] };
    if (patch.childId !== undefined) updated.childId = patch.childId;
    if (patch.parentId !== undefined) updated.parentId = patch.parentId;
    if (patch.startDate !== undefined) updated.startDate = patch.startDate;
    if (patch.endDate !== undefined) updated.endDate = patch.endDate;
    if (patch.noteStatus !== undefined) updated.noteStatus = patch.noteStatus;
    if (patch.submissionStatus !== undefined) {
      updated.submissionStatus = patch.submissionStatus;
    }
    if (patch.comment !== undefined) updated.comment = patch.comment;
    h.store.entries[idx] = updated;
    return updated;
  });
});

afterEach(() => {
  setOnline(true);
});

async function fillCreateForm(opts: {
  child: string;
  parent: string;
  firstDay?: string;
  lastDay?: string;
}) {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('radio', { name: opts.child }));
  await user.click(screen.getByRole('radio', { name: opts.parent }));
  if (opts.firstDay !== undefined) {
    fireEvent.change(screen.getByLabelText(/First day/), {
      target: { value: opts.firstDay },
    });
  }
  if (opts.lastDay !== undefined) {
    fireEvent.change(screen.getByLabelText(/Last day/), {
      target: { value: opts.lastDay },
    });
  }
}

describe('WINDOWS #5 — log an episode then see it as the newest History row', () => {
  it('saves a single-day episode and renders it first on /history with a formatted range and "1 day"', async () => {
    const user = userEvent.setup();
    const today = todayYmd();
    const curYear = today.slice(0, 4);
    h.store.entries = [
      makeEntry({
        id: 'older',
        childId: 'c2',
        parentId: 'p2',
        startDate: `${curYear}-01-05`,
        endDate: `${curYear}-01-05`,
      }),
    ];

    renderApp(['/history']);

    await user.click(await screen.findByRole('link', { name: 'nav-log' }));
    await fillCreateForm({ child: 'Mila', parent: 'Mum', firstDay: today });
    await user.click(screen.getByRole('button', { name: 'Save sick day' }));

    // Lands on the edit view with the quick-log saved banner.
    await screen.findByText(
      'Sick day saved. Adjust the dates, status or add a note below.',
    );
    expect(h.createEntry).toHaveBeenCalledTimes(1);
    expect(h.createEntry.mock.calls[0][0]).toMatchObject({
      childId: 'c1',
      parentId: 'p1',
      startDate: today,
    });
    // Single day: an empty last-day field is mirrored onto the start.
    expect(h.createEntry.mock.calls[0][0].endDate).toBe(today);

    await user.click(screen.getByRole('link', { name: 'nav-history' }));

    const range = formatDateRange(today, today);
    const rows = await screen.findAllByRole('listitem');
    expect(rows[0]).toHaveTextContent(`Mila ${DOT} ${range}`);
    expect(rows[0]).toHaveTextContent(`Mum ${DOT} 1 day`);
    // The pre-existing January episode is now the second (older) row.
    expect(rows[1]).toHaveTextContent('Ben');
  });
});

describe('WINDOWS #6 — cross-year range is refused inline with no create call', () => {
  it('shows the cross-year message under the date block and never fires the create mutation', async () => {
    const user = userEvent.setup();
    renderApp(['/log']);

    await fillCreateForm({
      child: 'Mila',
      parent: 'Mum',
      firstDay: '2026-12-20',
      lastDay: '2027-01-03',
    });
    await user.click(screen.getByRole('button', { name: 'Save sick day' }));

    expect(
      screen.getByText(/A sick day can't run across two calendar years\./),
    ).toBeInTheDocument();
    expect(h.createEntry).not.toHaveBeenCalled();

    // "Save inert": a second click still fires nothing.
    await user.click(screen.getByRole('button', { name: 'Save sick day' }));
    expect(h.createEntry).not.toHaveBeenCalled();
  });
});

describe('WINDOWS #7 — delete-failure keeps the confirm dialog open', () => {
  it('shows the delete-failure copy inside the still-open dialog and does not navigate', async () => {
    const user = userEvent.setup();
    h.deleteEntry.mockRejectedValue(new Error('network down'));
    h.store.entries = [makeEntry({ id: 'e1' })];

    renderApp(['/log?id=e1']);

    await user.click(await screen.findByRole('button', { name: 'Delete episode' }));
    await screen.findByText('Delete this sick day?');
    await user.click(screen.getByRole('button', { name: 'Delete' }));

    await screen.findByText(
      "Couldn't delete this episode. Check your connection and try again.",
    );
    // Dialog still open, still on the edit route.
    expect(screen.getByText('Delete this sick day?')).toBeInTheDocument();
    expect(screen.getByTestId('loc')).toHaveTextContent('/log?id=e1');
  });
});

describe('WINDOWS #8 — edit round-trip and overlap warning', () => {
  it('sends a patch covering every changed field on save', async () => {
    const user = userEvent.setup();
    h.store.entries = [makeEntry({ id: 'e1' })];
    renderApp(['/log?id=e1']);

    await user.click(await screen.findByRole('radio', { name: 'Ben' }));
    await user.click(screen.getByRole('radio', { name: 'Dad' }));
    fireEvent.change(screen.getByLabelText(/First day/), {
      target: { value: '2026-04-01' },
    });
    fireEvent.change(screen.getByLabelText(/Last day/), {
      target: { value: '2026-04-03' },
    });
    await user.click(screen.getByRole('radio', { name: 'Received' }));
    await user.click(screen.getByRole('radio', { name: 'Reimbursed' }));
    fireEvent.change(screen.getByLabelText('Note (optional)'), {
      target: { value: 'updated note' },
    });
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(h.updateEntry).toHaveBeenCalledTimes(1));
    expect(h.updateEntry.mock.calls[0][0]).toBe('e1');
    expect(h.updateEntry.mock.calls[0][1]).toEqual({
      childId: 'c2',
      parentId: 'p2',
      startDate: '2026-04-01',
      endDate: '2026-04-03',
      noteStatus: 'received',
      submissionStatus: 'reimbursed',
      comment: 'updated note',
    });
    await waitFor(() =>
      expect(screen.getByTestId('loc')).toHaveTextContent('/history'),
    );
  });

  it('re-opening a saved episode pre-fills every persisted field', async () => {
    h.store.entries = [
      makeEntry({
        id: 'e1',
        childId: 'c2',
        parentId: 'p2',
        startDate: '2026-04-01',
        endDate: '2026-04-03',
        noteStatus: 'received',
        submissionStatus: 'reimbursed',
        comment: 'updated note',
      }),
    ];
    renderApp(['/log?id=e1']);

    expect(await screen.findByRole('radio', { name: 'Ben' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Dad' })).toBeChecked();
    expect(screen.getByLabelText(/First day/)).toHaveValue('2026-04-01');
    expect(screen.getByLabelText(/Last day/)).toHaveValue('2026-04-03');
    expect(screen.getByRole('radio', { name: 'Received' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Reimbursed' })).toBeChecked();
    expect(screen.getByLabelText('Note (optional)')).toHaveValue('updated note');
  });

  it('warns (primary confirm) on a same-child overlap under the other parent, then still saves', async () => {
    const user = userEvent.setup();
    const today = todayYmd();
    h.store.entries = [
      makeEntry({ id: 'e1', childId: 'c1', parentId: 'p1', startDate: today, endDate: today }),
    ];
    renderApp(['/log']);

    await fillCreateForm({ child: 'Mila', parent: 'Dad', firstDay: today });
    await user.click(screen.getByRole('button', { name: 'Save sick day' }));

    await screen.findByText('This overlaps another sick day');
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByText(
        new RegExp(`Mum already logged Mila for ${formatDateRange(today, today)}`),
      ),
    ).toBeInTheDocument();
    expect(h.createEntry).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Save anyway' }));
    await waitFor(() => expect(h.createEntry).toHaveBeenCalledTimes(1));
  });

  it('does NOT warn when a different child is logged for the same dates', async () => {
    const user = userEvent.setup();
    const today = todayYmd();
    h.store.entries = [
      makeEntry({ id: 'e1', childId: 'c1', parentId: 'p1', startDate: today, endDate: today }),
    ];
    renderApp(['/log']);

    await fillCreateForm({ child: 'Ben', parent: 'Mum', firstDay: today });
    await user.click(screen.getByRole('button', { name: 'Save sick day' }));

    await waitFor(() => expect(h.createEntry).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('This overlaps another sick day')).not.toBeInTheDocument();
  });
});

describe('WINDOWS #11 — quick-log two-tap from Overview', () => {
  it('opens a blank create form with today prefilled when nothing is cached', async () => {
    const user = userEvent.setup();
    renderApp(['/']);

    await user.click(await screen.findByRole('button', { name: 'Log sick day' }));

    expect(screen.getByTestId('loc')).toHaveTextContent('/log');
    expect(await screen.findByLabelText(/First day/)).toHaveValue(todayYmd());
    for (const name of ['Mila', 'Ben', 'Mum', 'Dad']) {
      expect(screen.getByRole('radio', { name })).not.toBeChecked();
    }
  });

  it('pre-selects the last-used child and parent, then saves onto the edit view with the banner', async () => {
    const user = userEvent.setup();
    setLastUsed('c1', 'p1');
    renderApp(['/log']);

    expect(await screen.findByRole('radio', { name: 'Mila' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Mum' })).toBeChecked();

    await user.click(screen.getByRole('button', { name: 'Save sick day' }));

    await screen.findByText(
      'Sick day saved. Adjust the dates, status or add a note below.',
    );
    expect(screen.getByTestId('loc')).toHaveTextContent('/log?id=new1');
  });

  it('yields no child pre-selection when the cached child is archived', async () => {
    h.listChildren.mockResolvedValue([
      { ...CHILDREN[0], archivedAt: '2026-01-01' },
      CHILDREN[1],
    ]);
    setLastUsed('c1', 'p1');
    renderApp(['/log']);

    // Archived child is not offered in create mode at all.
    expect(await screen.findByRole('radio', { name: 'Ben' })).not.toBeChecked();
    expect(screen.queryByRole('radio', { name: 'Mila' })).not.toBeInTheDocument();
    // A still-valid cached parent stays pre-selected.
    expect(screen.getByRole('radio', { name: 'Mum' })).toBeChecked();
  });
});

describe('QUOTA-07 / D-11 — the over-limit save gate', () => {
  it('opens "This goes over a limit" and does not call create yet when a save would cross a per-child limit', async () => {
    const user = userEvent.setup();
    h.listYearConfigs.mockResolvedValue(YEAR_CONFIGS_2026);
    h.store.entries = [
      makeEntry({ id: 'a', childId: 'c1', parentId: 'p1', startDate: '2026-01-01', endDate: '2026-01-14' }),
    ];
    renderApp(['/log']);

    await fillCreateForm({
      child: 'Mila',
      parent: 'Mum',
      firstDay: '2026-02-01',
      lastDay: '2026-02-04',
    });
    await user.click(screen.getByRole('button', { name: 'Save sick day' }));

    await screen.findByText('This goes over a limit');
    expect(h.createEntry).not.toHaveBeenCalled();
  });

  it('"Save anyway" closes the dialog and calls create exactly once with the same payload', async () => {
    const user = userEvent.setup();
    h.listYearConfigs.mockResolvedValue(YEAR_CONFIGS_2026);
    h.store.entries = [
      makeEntry({ id: 'a', childId: 'c1', parentId: 'p1', startDate: '2026-01-01', endDate: '2026-01-14' }),
    ];
    renderApp(['/log']);

    await fillCreateForm({
      child: 'Mila',
      parent: 'Mum',
      firstDay: '2026-02-01',
      lastDay: '2026-02-04',
    });
    await user.click(screen.getByRole('button', { name: 'Save sick day' }));
    await screen.findByText('This goes over a limit');

    await user.click(screen.getByRole('button', { name: 'Save anyway' }));

    await waitFor(() => expect(h.createEntry).toHaveBeenCalledTimes(1));
    expect(h.createEntry.mock.calls[0][0]).toMatchObject({
      childId: 'c1',
      parentId: 'p1',
      startDate: '2026-02-01',
      endDate: '2026-02-04',
    });
    expect(screen.queryByText('This goes over a limit')).not.toBeInTheDocument();
  });

  it('"Go back" closes the dialog and calls no mutation at all', async () => {
    const user = userEvent.setup();
    h.listYearConfigs.mockResolvedValue(YEAR_CONFIGS_2026);
    h.store.entries = [
      makeEntry({ id: 'a', childId: 'c1', parentId: 'p1', startDate: '2026-01-01', endDate: '2026-01-14' }),
    ];
    renderApp(['/log']);

    await fillCreateForm({
      child: 'Mila',
      parent: 'Mum',
      firstDay: '2026-02-01',
      lastDay: '2026-02-04',
    });
    await user.click(screen.getByRole('button', { name: 'Save sick day' }));
    await screen.findByText('This goes over a limit');

    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Go back' }));

    expect(screen.queryByText('This goes over a limit')).not.toBeInTheDocument();
    expect(h.createEntry).not.toHaveBeenCalled();
  });

  it('a save landing exactly on the limit mutates directly with no dialog rendered', async () => {
    const user = userEvent.setup();
    h.listYearConfigs.mockResolvedValue(YEAR_CONFIGS_2026);
    h.store.entries = [
      makeEntry({ id: 'a', childId: 'c1', parentId: 'p1', startDate: '2026-01-01', endDate: '2026-01-12' }),
    ];
    renderApp(['/log']);

    await fillCreateForm({
      child: 'Mila',
      parent: 'Mum',
      firstDay: '2026-02-01',
      lastDay: '2026-02-03',
    });
    await user.click(screen.getByRole('button', { name: 'Save sick day' }));

    await waitFor(() => expect(h.createEntry).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('This goes over a limit')).not.toBeInTheDocument();
  });

  it('the overlap dialog appears first; the over-limit dialog opens only after it is confirmed, as two separate dialogs', async () => {
    const user = userEvent.setup();
    h.listYearConfigs.mockResolvedValue(YEAR_CONFIGS_2026);
    h.store.entries = [
      makeEntry({ id: 'a', childId: 'c1', parentId: 'p1', startDate: '2026-01-01', endDate: '2026-01-14' }),
      makeEntry({ id: 'b', childId: 'c1', parentId: 'p2', startDate: '2026-02-01', endDate: '2026-02-01' }),
    ];
    renderApp(['/log']);

    await fillCreateForm({
      child: 'Mila',
      parent: 'Mum',
      firstDay: '2026-02-01',
      lastDay: '2026-02-02',
    });
    await user.click(screen.getByRole('button', { name: 'Save sick day' }));

    await screen.findByText('This overlaps another sick day');
    expect(screen.queryByText('This goes over a limit')).not.toBeInTheDocument();
    expect(h.createEntry).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Save anyway' }));

    await screen.findByText('This goes over a limit');
    expect(screen.queryByText('This overlaps another sick day')).not.toBeInTheDocument();
    expect(h.createEntry).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Save anyway' }));
    await waitFor(() => expect(h.createEntry).toHaveBeenCalledTimes(1));
  });

  it('renders the per-child-only body naming the parent, child, year, used, limit and over amount', async () => {
    const user = userEvent.setup();
    h.listYearConfigs.mockResolvedValue(YEAR_CONFIGS_2026);
    h.store.entries = [
      makeEntry({ id: 'a', childId: 'c1', parentId: 'p1', startDate: '2026-01-01', endDate: '2026-01-14' }),
    ];
    renderApp(['/log']);

    await fillCreateForm({
      child: 'Mila',
      parent: 'Mum',
      firstDay: '2026-02-01',
      lastDay: '2026-02-04',
    });
    await user.click(screen.getByRole('button', { name: 'Save sick day' }));

    await screen.findByText('This goes over a limit');
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByText(
        "Mum's days for Mila in 2026 would reach 18 of 15 — 3 day(s) over the limit you set. You can still save it.",
      ),
    ).toBeInTheDocument();
  });

  it('renders the cap-only body naming the parent, year, total used, cap and over amount', async () => {
    const user = userEvent.setup();
    h.listYearConfigs.mockResolvedValue(YEAR_CONFIGS_2026);
    h.store.entries = [
      makeEntry({ id: 'a', childId: 'c1', parentId: 'p1', startDate: '2026-01-01', endDate: '2026-01-05' }), // 5 days
      makeEntry({ id: 'b', childId: 'c2', parentId: 'p1', startDate: '2026-02-01', endDate: '2026-03-01' }), // 29 days
    ];
    renderApp(['/log']);

    await fillCreateForm({
      child: 'Mila',
      parent: 'Mum',
      firstDay: '2026-04-01',
      lastDay: '2026-04-02',
    });
    await user.click(screen.getByRole('button', { name: 'Save sick day' }));

    await screen.findByText('This goes over a limit');
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByText(
        "Mum's total days in 2026 would reach 36 of 35 — 1 day(s) over the overall cap you set. You can still save it.",
      ),
    ).toBeInTheDocument();
  });

  it('renders the both-meters body naming both over amounts', async () => {
    const user = userEvent.setup();
    h.listYearConfigs.mockResolvedValue(YEAR_CONFIGS_2026);
    h.store.entries = [
      makeEntry({ id: 'a', childId: 'c1', parentId: 'p1', startDate: '2026-01-01', endDate: '2026-01-14' }), // 14 days
      makeEntry({ id: 'b', childId: 'c2', parentId: 'p1', startDate: '2026-02-01', endDate: '2026-02-20' }), // 20 days
    ];
    renderApp(['/log']);

    await fillCreateForm({
      child: 'Mila',
      parent: 'Mum',
      firstDay: '2026-03-01',
      lastDay: '2026-03-02',
    });
    await user.click(screen.getByRole('button', { name: 'Save sick day' }));

    await screen.findByText('This goes over a limit');
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).getByText(
        "This would put Mum 1 day(s) over Mila's limit and 1 day(s) over the overall cap for 2026. You can still save it.",
      ),
    ).toBeInTheDocument();
  });
});

describe('PWA-03 — offline mutation gate on /log save control', () => {
  const OFFLINE_GATE_TEXT = "You're offline — connect to make changes.";

  it('disables the save control and shows the offline gate copy while offline', async () => {
    setOnline(false);
    renderApp(['/log']);

    const save = await screen.findByRole('button', { name: 'Save sick day' });
    expect(save).toBeDisabled();
    expect(screen.getByText(OFFLINE_GATE_TEXT)).toBeInTheDocument();
  });

  it('does not call create when the disabled save control is clicked while offline', async () => {
    setOnline(false);
    renderApp(['/log']);

    const save = await screen.findByRole('button', { name: 'Save sick day' });
    fireEvent.click(save);
    expect(h.createEntry).not.toHaveBeenCalled();
  });

  it('enables the save control and hides the gate copy while online', async () => {
    renderApp(['/log']);

    const save = await screen.findByRole('button', { name: 'Save sick day' });
    expect(save).not.toBeDisabled();
    expect(screen.queryByText(OFFLINE_GATE_TEXT)).not.toBeInTheDocument();
  });

  it('keeps typed values and re-enables the save control without auto-submitting when connectivity returns mid-edit', async () => {
    renderApp(['/log']);
    await fillCreateForm({ child: 'Mila', parent: 'Mum', firstDay: '2026-05-01' });

    setOnline(false);
    const save = await screen.findByRole('button', { name: 'Save sick day' });
    expect(save).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Mila' })).toBeChecked();
    expect(screen.getByLabelText(/First day/)).toHaveValue('2026-05-01');

    setOnline(true);
    expect(screen.getByRole('button', { name: 'Save sick day' })).not.toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Mila' })).toBeChecked();
    expect(screen.getByLabelText(/First day/)).toHaveValue('2026-05-01');
    expect(h.createEntry).not.toHaveBeenCalled();
  });

  it('does not render the save-failure copy alongside the offline gate copy', async () => {
    h.createEntry.mockRejectedValueOnce(new Error('network down'));
    const user = userEvent.setup();
    renderApp(['/log']);
    await fillCreateForm({ child: 'Mila', parent: 'Mum', firstDay: '2026-05-01' });
    await user.click(screen.getByRole('button', { name: 'Save sick day' }));
    await screen.findByText("Couldn't save. Check your connection and try again.");

    setOnline(false);
    expect(screen.getByText(OFFLINE_GATE_TEXT)).toBeInTheDocument();
    expect(
      screen.queryByText("Couldn't save. Check your connection and try again."),
    ).not.toBeInTheDocument();
  });
});
