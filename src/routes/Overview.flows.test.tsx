// Rendered-flow test for the Overview quota grid (03-01 Task 1 tracer — RED
// first). The PocketBase layer is mocked at the src/api/ seam; components are
// wrapped in the app's real providers (a test QueryClient + MemoryRouter).
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Child, Entry, Parent, YearConfig } from '../api/types';

const h = vi.hoisted(() => ({
  listEntries: vi.fn(),
  listChildren: vi.fn(),
  listParents: vi.fn(),
  getYearConfig: vi.fn(),
  listYearConfigs: vi.fn(),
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
}));

import { Overview } from './Overview';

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

function renderOverview() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/']}>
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
  for (const fn of [h.listEntries, h.listChildren, h.listParents, h.getYearConfig, h.listYearConfigs]) {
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
