// Rendered-flow test for the /summary Year Summary screen (EXP-01/EXP-02).
// The PocketBase layer is mocked at the src/api/ seam; components are wrapped
// in the app's real providers (a test QueryClient + MemoryRouter), mirroring
// Overview.flows.test.tsx's harness.
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Child, Entry, Parent } from '../api/types';

const h = vi.hoisted(() => ({
  listEntries: vi.fn(),
  listChildren: vi.fn(),
  listParents: vi.fn(),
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
  getYearConfig: vi.fn(),
  listYearConfigs: vi.fn(),
  upsertYearConfig: vi.fn(),
  renameParent: vi.fn(),
}));

import { YearSummary } from './YearSummary';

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

// Mila has two 2026 episodes (one single-day); Jonas has none in 2026.
const ENTRIES: Entry[] = [
  makeEntry({
    id: 'e1',
    childId: 'c1',
    parentId: 'p1',
    startDate: '2026-03-02',
    endDate: '2026-03-04',
    noteStatus: 'received',
    submissionStatus: 'submitted',
  }),
  makeEntry({
    id: 'e2',
    childId: 'c1',
    parentId: 'p2',
    startDate: '2026-05-05',
    endDate: '2026-05-05',
    noteStatus: 'pending',
    submissionStatus: 'not_submitted',
  }),
];

function renderYearSummary(initialPath = '/summary?year=2026') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>
        <YearSummary />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-06-15T12:00:00'));
  for (const fn of [h.listEntries, h.listChildren, h.listParents]) {
    fn.mockReset();
  }
  h.listChildren.mockResolvedValue(CHILDREN);
  h.listParents.mockResolvedValue(PARENTS);
  h.listEntries.mockResolvedValue(ENTRIES);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Year Summary — populated state', () => {
  it('shows the title, a Mila section with the table headers and rows, a totals line, and no Jonas section', async () => {
    renderYearSummary();

    expect(await screen.findByText('Year summary — 2026')).toBeInTheDocument();
    const milaHeading = await screen.findByText('Mila');
    expect(milaHeading).toBeInTheDocument();
    expect(screen.queryByText('Jonas')).not.toBeInTheDocument();

    expect(screen.getByText('Dates')).toBeInTheDocument();
    expect(screen.getByText('Days')).toBeInTheDocument();
    expect(screen.getByText('Parent')).toBeInTheDocument();
    expect(screen.getByText("Doctor's note")).toBeInTheDocument();
    expect(screen.getByText('Submission')).toBeInTheDocument();

    const headerCells = screen
      .getAllByRole('columnheader')
      .map((cell) => cell.textContent);
    expect(headerCells).toEqual(['Dates', 'Days', 'Parent', "Doctor's note", 'Submission']);

    expect(screen.getByText('Total: 4 day(s)')).toBeInTheDocument();
  });

  it('renders status text matching the existing badge labels with no StatusBadge pill present', async () => {
    const { container } = renderYearSummary();

    await screen.findByText('Note received');
    expect(screen.getByText('Note received')).toBeInTheDocument();
    expect(screen.getByText('Submitted')).toBeInTheDocument();
    expect(screen.getByText('Note pending')).toBeInTheDocument();
    expect(screen.getByText('Not submitted')).toBeInTheDocument();

    expect(container.querySelector('[class*="badge"]')).toBeNull();
  });
});

describe('Year Summary — empty state', () => {
  it('shows the empty heading/body and no Print/Share actions when every child has zero entries that year', async () => {
    h.listEntries.mockResolvedValue([]);
    renderYearSummary();

    expect(await screen.findByText('No episodes in 2026')).toBeInTheDocument();
    expect(screen.getByText('Nothing was logged for this year yet.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Print / Save as PDF' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Share' })).not.toBeInTheDocument();
  });
});

describe('Year Summary — load-failure state', () => {
  it('shows the load-failure copy and Retry, which re-invokes the mocked list function', async () => {
    h.listEntries.mockRejectedValue(new Error('network down'));
    const user = userEvent.setup();
    renderYearSummary();

    await screen.findByText("Couldn't load your data. Check your connection, then retry.");
    const callsBefore = h.listEntries.mock.calls.length;

    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(h.listEntries.mock.calls.length).toBeGreaterThan(callsBefore);
  });
});

describe('Year Summary — Print action', () => {
  it('calls window.print exactly once when Print / Save as PDF is clicked', async () => {
    const printSpy = vi.fn();
    vi.stubGlobal('print', printSpy);
    const user = userEvent.setup();
    renderYearSummary();

    await screen.findByRole('button', { name: 'Print / Save as PDF' });
    await user.click(screen.getByRole('button', { name: 'Print / Save as PDF' }));

    expect(printSpy).toHaveBeenCalledTimes(1);
  });
});

describe('Year Summary — Share action', () => {
  afterEach(() => {
    // Restore navigator to its real jsdom shape between tests — these tests
    // patch individual properties (share/clipboard) rather than replacing
    // the whole navigator object, so other globals (userAgent, onLine, …)
    // stay intact for later tests.
    Reflect.deleteProperty(navigator, 'share');
  });

  it('calls navigator.share once with year/child/status text and shows no toast when available', async () => {
    const shareSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: shareSpy, configurable: true });
    const user = userEvent.setup();
    renderYearSummary();

    await screen.findByRole('button', { name: 'Share' });
    await user.click(screen.getByRole('button', { name: 'Share' }));

    await waitFor(() => expect(shareSpy).toHaveBeenCalledTimes(1));
    const arg = shareSpy.mock.calls[0][0] as { text: string };
    expect(arg.text).toContain('2026');
    expect(arg.text).toContain('Mila');
    expect(arg.text).toContain('Note received');
    expect(screen.queryByText('Copied — paste into Mail or Notes.')).not.toBeInTheDocument();
  });

  it('renders no error and no toast when the native share sheet is cancelled (AbortError)', async () => {
    const abortError = new DOMException('cancelled', 'AbortError');
    const shareSpy = vi.fn().mockRejectedValue(abortError);
    Object.defineProperty(navigator, 'share', { value: shareSpy, configurable: true });
    const user = userEvent.setup();
    renderYearSummary();

    await screen.findByRole('button', { name: 'Share' });
    await user.click(screen.getByRole('button', { name: 'Share' }));

    await waitFor(() => expect(shareSpy).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('Copied — paste into Mail or Notes.')).not.toBeInTheDocument();
  });

  it('falls back to clipboard.writeText and shows the toast when Web Share is unavailable', async () => {
    // userEvent.setup() attaches its own navigator.clipboard stub (for
    // .copy()/.paste()) — call it first, then override writeText on the
    // stub it installed, so our spy isn't clobbered by a later setup() call.
    const user = userEvent.setup();
    const writeTextSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator.clipboard, 'writeText', {
      value: writeTextSpy,
      configurable: true,
    });
    renderYearSummary();

    await screen.findByRole('button', { name: 'Share' });
    await user.click(screen.getByRole('button', { name: 'Share' }));

    await waitFor(() => expect(writeTextSpy).toHaveBeenCalledTimes(1));
    const text = writeTextSpy.mock.calls[0][0] as string;
    expect(text).toContain('2026');
    expect(await screen.findByText('Copied — paste into Mail or Notes.')).toBeInTheDocument();
  });
});

describe('Year Summary — year parameter fallback', () => {
  it('falls back to the current calendar year without throwing when no year param is present', async () => {
    expect(() => renderYearSummary('/summary')).not.toThrow();
    expect(await screen.findByText('Year summary — 2026')).toBeInTheDocument();
  });
});
