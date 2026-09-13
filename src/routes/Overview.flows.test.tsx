// Rendered-flow test for the Overview quota grid (03-01 Task 1 tracer — RED
// first). The PocketBase layer is mocked at the src/api/ seam; components are
// wrapped in the app's real providers (a test QueryClient + MemoryRouter).
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Child, Entry, Parent, YearConfig } from '../api/types';

const h = vi.hoisted(() => ({
  listEntries: vi.fn(),
  listChildren: vi.fn(),
  listParents: vi.fn(),
  getYearConfig: vi.fn(),
  listYearConfigs: vi.fn(),
  upsertYearConfig: vi.fn(),
  renameParent: vi.fn(),
}));

vi.mock('../api/entries', () => ({
  listEntries: h.listEntries,
  createEntry: vi.fn(),
  updateEntry: vi.fn(),
  deleteEntry: vi.fn(),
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
  getYearConfig: h.getYearConfig,
  listYearConfigs: h.listYearConfigs,
  // Not yet built (03-05) — mocked here only so the CONF-03 read-time test
  // (below) can assert viewing an unconfigured year never writes (T-03-10).
  upsertYearConfig: h.upsertYearConfig,
  renameParent: h.renameParent,
}));

import { Overview } from './Overview';
import { childrenQueryKey } from '../hooks/useChildren';
import { entriesQueryKey } from '../hooks/useEntries';
import { parentsQueryKey } from '../hooks/useParents';
import { yearConfigsQueryKey } from '../hooks/useYearConfigs';

function LocationDisplay() {
  const loc = useLocation();
  return <div data-testid="loc">{loc.pathname + loc.search}</div>;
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
    name: 'Jonas',
    birthDate: null,
    archivedAt: null,
    createdAt: '2026-01-01 00:00:00.000Z',
    updatedAt: '2026-01-01 00:00:00.000Z',
  },
];

const PARENTS: Parent[] = [
  { id: 'p1', displayName: 'Anna' },
  { id: 'p2', displayName: 'Ben' },
];

const YEAR_CONFIGS: YearConfig[] = [
  { id: 'yc1', year: 2026, perChildLimit: 15, perParentCap: 35 },
];

function makeEntry(over: Partial<Entry>): Entry {
  return {
    id: 'e',
    childId: 'c1',
    parentId: 'p1',
    startDate: '2026-01-01',
    endDate: '2026-01-01',
    noteStatus: 'not_needed',
    submissionStatus: 'not_submitted',
    comment: null,
    createdAt: '2026-01-01 00:00:00.000Z',
    updatedAt: '2026-01-01 00:00:00.000Z',
    ...over,
  };
}

// Anna/Mila 2..7 Mar (two overlapping ranges) = 6 distinct days, not 8.
// Ben/Mila 1..2 May = 2 days. Ben/Jonas a single day = 1 day.
const ENTRIES: Entry[] = [
  makeEntry({
    id: 'e1',
    childId: 'c1',
    parentId: 'p1',
    startDate: '2026-03-02',
    endDate: '2026-03-05',
  }),
  makeEntry({
    id: 'e2',
    childId: 'c1',
    parentId: 'p1',
    startDate: '2026-03-04',
    endDate: '2026-03-07',
  }),
  makeEntry({
    id: 'e3',
    childId: 'c1',
    parentId: 'p2',
    startDate: '2026-05-01',
    endDate: '2026-05-02',
  }),
  makeEntry({
    id: 'e4',
    childId: 'c2',
    parentId: 'p2',
    startDate: '2026-02-10',
    endDate: '2026-02-10',
  }),
];

function renderOverview(client?: QueryClient) {
  const queryClient =
    client ??
    new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/']}>
        <LocationDisplay />
        <Overview />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  // Freeze "today" inside 2026 so `todayYmd().slice(0, 4)` always resolves to
  // the fixture year regardless of the host clock (mirrors entryDates.test.ts
  // freezeYear()) — local time, no trailing Z. Only `Date` is faked (not
  // timers) so testing-library's findBy*/waitFor polling still advances.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-06-15T12:00:00'));
  for (const fn of [
    h.listEntries,
    h.listChildren,
    h.listParents,
    h.getYearConfig,
    h.listYearConfigs,
    h.upsertYearConfig,
    h.renameParent,
  ]) {
    fn.mockReset();
  }
  h.listChildren.mockResolvedValue(CHILDREN);
  h.listParents.mockResolvedValue(PARENTS);
  h.listEntries.mockResolvedValue(ENTRIES);
  h.listYearConfigs.mockResolvedValue(YEAR_CONFIGS);
  h.getYearConfig.mockResolvedValue(YEAR_CONFIGS[0]);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Overview — the quota grid renders real used/limit figures (Task 1 tracer)', () => {
  it('shows the distinct-date union figure per parent, per child, keeps the quick-log CTA, and orders cards by useChildren order', async () => {
    renderOverview();

    const milaTitle = await screen.findByText('Mila');
    const milaCard = milaTitle.closest('div')!;
    expect(milaCard).toHaveTextContent(/Anna.*6 \/ 15/s);
    expect(milaCard).toHaveTextContent(/Ben.*2 \/ 15/s);

    const jonasTitle = screen.getByText('Jonas');
    const jonasCard = jonasTitle.closest('div')!;
    expect(jonasCard).toHaveTextContent(/Anna.*0 \/ 15/s);
    expect(jonasCard).toHaveTextContent(/Ben.*1 \/ 15/s);

    expect(screen.getByRole('button', { name: 'Log sick day' })).toBeInTheDocument();

    // Cards render in useChildren order (Mila before Jonas) regardless of figures.
    const bodyText = document.body.textContent ?? '';
    expect(bodyText.indexOf('Mila')).toBeLessThan(bodyText.indexOf('Jonas'));
  });
});

describe('Overview — loading state (Task 2)', () => {
  it('renders without throwing and keeps the quick-log CTA while all four queries are in flight', () => {
    h.listChildren.mockReturnValue(new Promise(() => {}));
    h.listParents.mockReturnValue(new Promise(() => {}));
    h.listEntries.mockReturnValue(new Promise(() => {}));
    h.listYearConfigs.mockReturnValue(new Promise(() => {}));

    renderOverview();

    expect(screen.getByRole('button', { name: 'Log sick day' })).toBeInTheDocument();
    expect(screen.queryByText('Mila')).not.toBeInTheDocument();
  });
});

describe('Overview — load failure (Task 2)', () => {
  it('shows the error copy and a Retry action while keeping the quick-log CTA usable', async () => {
    h.listEntries.mockRejectedValue(new Error('network down'));

    renderOverview();

    await screen.findByText(
      "Couldn't load your overview. Check your connection, then retry.",
    );
    expect(screen.getByRole('button', { name: 'Log sick day' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});

describe('Overview — zero children (Task 2, D-08)', () => {
  it('replaces everything below the title with the "No children yet" empty state', async () => {
    h.listChildren.mockResolvedValue([]);

    renderOverview();

    await screen.findByText('No children yet');
    expect(
      screen.getByText(
        'Add the children you want to track sick days for, then their quota appears here.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go to Children' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Log sick day' })).not.toBeInTheDocument();
  });
});

describe('Overview — archived-child card visibility (D-06, Task 2)', () => {
  it('renders no card for an archived child with zero episodes in the viewed year', async () => {
    h.listChildren.mockResolvedValue([
      CHILDREN[0],
      { ...CHILDREN[1], archivedAt: '2026-01-01' },
    ]);
    h.listEntries.mockResolvedValue([]);

    renderOverview();

    await screen.findByText('Mila');
    expect(screen.queryByText('Jonas')).not.toBeInTheDocument();
  });

  it('still renders a card for an archived child that has an episode in the viewed year', async () => {
    h.listChildren.mockResolvedValue([
      CHILDREN[0],
      { ...CHILDREN[1], archivedAt: '2026-01-01' },
    ]);
    h.listEntries.mockResolvedValue([
      makeEntry({ id: 'e9', childId: 'c2', parentId: 'p1', startDate: '2026-04-01', endDate: '2026-04-01' }),
    ]);

    renderOverview();

    await screen.findByText('Mila');
    expect(screen.getByText('Jonas (archived)')).toBeInTheDocument();
  });

  it("renders the archived child's title suffixed with \" (archived)\" (D-06, Task 2)", async () => {
    h.listChildren.mockResolvedValue([
      CHILDREN[0],
      { ...CHILDREN[1], archivedAt: '2026-01-01' },
    ]);
    h.listEntries.mockResolvedValue([
      makeEntry({ id: 'e9', childId: 'c2', parentId: 'p1', startDate: '2026-04-01', endDate: '2026-04-01' }),
    ]);

    renderOverview();

    await screen.findByText('Mila');
    expect(screen.getByText('Jonas (archived)')).toBeInTheDocument();
  });
});

const SINGLE_CHILD: Child[] = [
  {
    id: 'c1',
    name: 'Mila',
    birthDate: null,
    archivedAt: null,
    createdAt: '2026-01-01 00:00:00.000Z',
    updatedAt: '2026-01-01 00:00:00.000Z',
  },
];

describe('Overview — quota state markers near/at_limit/over (D-04/D-07, Task 2)', () => {
  it('renders "near" (and neither "at limit" nor an over label) for a parent at 12 of 15', async () => {
    h.listChildren.mockResolvedValue(SINGLE_CHILD);
    h.listEntries.mockResolvedValue([
      makeEntry({ id: 'e1', childId: 'c1', parentId: 'p1', startDate: '2026-01-01', endDate: '2026-01-12' }),
    ]);

    renderOverview();

    const title = await screen.findByText('Mila');
    const card = title.closest('div')!;
    expect(card).toHaveTextContent(/Anna.*12 \/ 15.*near/s);
    expect(card).not.toHaveTextContent('at limit');
    expect(card).not.toHaveTextContent(/\+\d+ over/);
  });

  it('renders "at limit" (not "near") for a parent at 15 of 15', async () => {
    h.listChildren.mockResolvedValue(SINGLE_CHILD);
    h.listEntries.mockResolvedValue([
      makeEntry({ id: 'e1', childId: 'c1', parentId: 'p1', startDate: '2026-01-01', endDate: '2026-01-15' }),
    ]);

    renderOverview();

    const title = await screen.findByText('Mila');
    const card = title.closest('div')!;
    expect(card).toHaveTextContent(/Anna.*15 \/ 15.*at limit/s);
    expect(card).not.toHaveTextContent('near');
  });

  it('renders "+3 over" for a parent at 18 of 15', async () => {
    h.listChildren.mockResolvedValue(SINGLE_CHILD);
    h.listEntries.mockResolvedValue([
      makeEntry({ id: 'e1', childId: 'c1', parentId: 'p1', startDate: '2026-01-01', endDate: '2026-01-18' }),
    ]);

    renderOverview();

    const title = await screen.findByText('Mila');
    const card = title.closest('div')!;
    expect(card).toHaveTextContent(/Anna.*18 \/ 15.*\+3 over/s);
  });

  it('renders no marker text at all for a parent at 11 of 15 — QuotaStateMarker renders nothing for ok', async () => {
    h.listChildren.mockResolvedValue(SINGLE_CHILD);
    h.listEntries.mockResolvedValue([
      makeEntry({ id: 'e1', childId: 'c1', parentId: 'p1', startDate: '2026-01-01', endDate: '2026-01-11' }),
    ]);

    renderOverview();

    const title = await screen.findByText('Mila');
    const card = title.closest('div')!;
    expect(card).toHaveTextContent(/Anna.*11 \/ 15/s);
    expect(card).not.toHaveTextContent('near');
    expect(card).not.toHaveTextContent('at limit');
    expect(card).not.toHaveTextContent(/\+\d+ over/);
  });
});

describe('Overview — the Overall cap card renders last (D-06, Task 2)', () => {
  it("shows each parent's total across children against 35, as the last card", async () => {
    renderOverview();

    await screen.findByText('Mila');
    const capTitle = await screen.findByText('Overall cap');
    const capCard = capTitle.closest('div')!;
    expect(capCard).toHaveTextContent(/Anna.*6 \/ 35/s);
    expect(capCard).toHaveTextContent(/Ben.*3 \/ 35/s);

    const titles = screen.getAllByText(/^(Mila|Jonas|Overall cap)$/);
    expect(titles[titles.length - 1]).toHaveTextContent('Overall cap');
  });

  it('keeps the Overall cap card last even when a per-child card is in the over state', async () => {
    h.listChildren.mockResolvedValue([CHILDREN[0]]);
    h.listEntries.mockResolvedValue([
      makeEntry({ id: 'e1', childId: 'c1', parentId: 'p1', startDate: '2026-01-01', endDate: '2026-01-18' }),
    ]);

    renderOverview();

    await screen.findByText('+3 over');
    const titles = screen.getAllByText(/^(Mila|Overall cap)$/);
    expect(titles[titles.length - 1]).toHaveTextContent('Overall cap');
  });
});

describe('Overview — screen order: title, CTA, year switcher, grid, needs attention (Task 2)', () => {
  it('renders the sections in the expected top-to-bottom order', async () => {
    renderOverview();

    await screen.findByText('Mila');
    await screen.findByText('Needs attention');

    const bodyText = document.body.textContent ?? '';
    const titleIdx = bodyText.indexOf('Overview');
    const ctaIdx = bodyText.indexOf('Log sick day');
    const switcherIdx = bodyText.indexOf('2026');
    const gridIdx = bodyText.indexOf('Mila');
    const attentionIdx = bodyText.indexOf('Needs attention');

    expect(titleIdx).toBeGreaterThanOrEqual(0);
    expect(titleIdx).toBeLessThan(ctaIdx);
    expect(ctaIdx).toBeLessThan(switcherIdx);
    expect(switcherIdx).toBeLessThan(gridIdx);
    expect(gridIdx).toBeLessThan(attentionIdx);
  });
});

describe('Overview — the year switcher re-derives the whole screen (QUOTA-05, D-10)', () => {
  it('pressing "Previous year" changes the year label and the grid figures, leaving 2026 unaffected', async () => {
    h.listEntries.mockResolvedValue([
      ...ENTRIES,
      makeEntry({
        id: 'e5',
        childId: 'c1',
        parentId: 'p1',
        startDate: '2025-01-01',
        endDate: '2025-01-03',
      }),
    ]);

    renderOverview();
    await screen.findByText('Mila');
    expect(screen.getByRole('group', { name: 'Selected year' })).toHaveTextContent('2026');

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Previous year' }));

    await screen.findByText('2025');
    const milaCard = screen.getByText('Mila').closest('div')!;
    expect(milaCard).toHaveTextContent(/Anna.*3 \/ 15/s);
    expect(milaCard).not.toHaveTextContent('6 / 15');
  });

  it('disables "Previous year" at the oldest available year and "Next year" at the newest', async () => {
    h.listEntries.mockResolvedValue([
      ...ENTRIES,
      makeEntry({
        id: 'e5',
        childId: 'c1',
        parentId: 'p1',
        startDate: '2025-01-01',
        endDate: '2025-01-01',
      }),
    ]);

    renderOverview();
    await screen.findByText('Mila');

    expect(screen.getByRole('button', { name: 'Next year' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Previous year' }));
    await screen.findByText('2025');

    expect(screen.getByRole('button', { name: 'Previous year' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });
});

describe('Overview — the new-year rollover is a non-event (QUOTA-06, D-10, Pitfall 6)', () => {
  it('defaults to the new year at zero while 2026 stays selectable with its own figures', async () => {
    vi.setSystemTime(new Date('2027-01-01T09:00:00'));

    renderOverview();

    await screen.findByText('2027');
    const milaTitle = await screen.findByText('Mila');
    const milaCard = milaTitle.closest('div')!;
    expect(milaCard).toHaveTextContent(/Anna.*0 \/ 15/s);
    expect(milaCard).toHaveTextContent(/Ben.*0 \/ 15/s);

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Previous year' }));

    await screen.findByText('2026');
    const milaCardAfter = screen.getByText('Mila').closest('div')!;
    expect(milaCardAfter).toHaveTextContent(/Anna.*6 \/ 15/s);
  });
});

describe('Overview — needs-attention list (ALERT-03/04)', () => {
  it('renders a row for a pending note and navigates to /log?id=… on click', async () => {
    h.listEntries.mockResolvedValue([
      makeEntry({
        id: 'e7',
        childId: 'c1',
        parentId: 'p1',
        startDate: '2026-03-02',
        endDate: '2026-03-02',
        noteStatus: 'pending',
        submissionStatus: 'submitted',
      }),
    ]);

    renderOverview();

    await screen.findByText('Note pending');
    const rows = screen.getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Mila');
    expect(rows[0]).toHaveTextContent('Note pending');

    const user = userEvent.setup();
    await user.click(screen.getByRole('link', { name: /Mila/ }));

    const loc = screen.getByTestId('loc');
    expect(loc).toHaveTextContent('/log');
    expect(loc.textContent).toContain('id=e7');
  });

  it('shows "Nothing needs attention." when every episode\'s paperwork is complete', async () => {
    h.listEntries.mockResolvedValue([
      makeEntry({ id: 'e8', noteStatus: 'received', submissionStatus: 'reimbursed' }),
    ]);

    renderOverview();

    await screen.findByText('Mila');
    expect(await screen.findByText('Nothing needs attention.')).toBeInTheDocument();
  });

  it('removes a row once the entry is dropped from the store and the tree re-renders, with no dismissal interaction', async () => {
    h.listEntries.mockResolvedValue([
      makeEntry({ id: 'e9', noteStatus: 'pending', submissionStatus: 'submitted' }),
    ]);

    const { unmount } = renderOverview();
    await screen.findByText('Note pending');

    unmount();
    h.listEntries.mockResolvedValue([]);
    renderOverview();

    expect(await screen.findByText('Nothing needs attention.')).toBeInTheDocument();
    expect(screen.queryByText('Note pending')).not.toBeInTheDocument();
  });
});

describe('Overview — the inherited-year limits note (CONF-03, D-16, T-03-10)', () => {
  it('shows the inherited-limits note for a year with no config row, without any config write', async () => {
    h.listEntries.mockResolvedValue([
      ...ENTRIES,
      makeEntry({
        id: 'e6',
        childId: 'c1',
        parentId: 'p1',
        startDate: '2025-02-01',
        endDate: '2025-02-01',
      }),
    ]);

    renderOverview();
    await screen.findByText('Mila');

    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Previous year' }));

    expect(await screen.findByText(/Showing 2026's limits/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: "set 2025's in Settings" })).toBeInTheDocument();

    expect(h.listYearConfigs).toHaveBeenCalled();
    expect(h.upsertYearConfig).not.toHaveBeenCalled();
    expect(h.renameParent).not.toHaveBeenCalled();
  });
});

describe('Overview — cold offline open renders the persisted cache, not the load-failure card (PWA-02)', () => {
  afterEach(() => {
    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: true,
    });
  });

  it('shows real seeded figures and no ErrorCard when every API call rejects and navigator.onLine is false', async () => {
    // Simulates a restored PersistQueryClientProvider cache: the four queries
    // already hold last-synced data before any network request is attempted.
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    client.setQueryData(childrenQueryKey, CHILDREN);
    client.setQueryData(parentsQueryKey, PARENTS);
    client.setQueryData(entriesQueryKey, ENTRIES);
    client.setQueryData(yearConfigsQueryKey, YEAR_CONFIGS);

    Object.defineProperty(navigator, 'onLine', {
      configurable: true,
      value: false,
    });
    h.listChildren.mockRejectedValue(new Error('offline'));
    h.listParents.mockRejectedValue(new Error('offline'));
    h.listEntries.mockRejectedValue(new Error('offline'));
    h.listYearConfigs.mockRejectedValue(new Error('offline'));

    renderOverview(client);

    const milaTitle = await screen.findByText('Mila');
    const milaCard = milaTitle.closest('div')!;
    expect(milaCard).toHaveTextContent(/Anna.*6 \/ 15/s);

    expect(
      screen.queryByText("Couldn't load your overview. Check your connection, then retry."),
    ).not.toBeInTheDocument();
  });
});
