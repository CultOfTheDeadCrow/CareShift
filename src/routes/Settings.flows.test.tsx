// Rendered-flow tests for the Settings screen's "Yearly limits" and "Parent
// names" sections (CONF-01..04, D-14, D-16, D-17). The PocketBase layer is
// mocked at the src/api/ seam; components are wrapped in the app's real
// providers (a test QueryClient + MemoryRouter), mirroring
// Overview.flows.test.tsx's harness.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Entry, Parent, YearConfig } from '../api/types';

const h = vi.hoisted(() => ({
  store: { parents: [] as Parent[] },
  listEntries: vi.fn(),
  listParents: vi.fn(),
  getYearConfig: vi.fn(),
  listYearConfigs: vi.fn(),
  upsertYearConfig: vi.fn(),
  renameParent: vi.fn(),
  logout: vi.fn(),
  isIosSafari: vi.fn(),
  isStandalone: vi.fn(),
  canInstall: vi.fn(),
  promptInstall: vi.fn(),
  subscribeInstallAvailability: vi.fn(),
}));

vi.mock('../api/entries', () => ({
  listEntries: h.listEntries,
  createEntry: vi.fn(),
  updateEntry: vi.fn(),
  deleteEntry: vi.fn(),
}));

vi.mock('../api/config', () => ({
  listParents: h.listParents,
  getYearConfig: h.getYearConfig,
  listYearConfigs: h.listYearConfigs,
  upsertYearConfig: h.upsertYearConfig,
  renameParent: h.renameParent,
}));

vi.mock('../api/auth', () => ({
  logout: h.logout,
  getSession: vi.fn(() => null),
}));

vi.mock('../platform/ios', () => ({
  isIosSafari: h.isIosSafari,
  isStandalone: h.isStandalone,
}));

vi.mock('../platform/installPrompt', () => ({
  canInstall: h.canInstall,
  promptInstall: h.promptInstall,
  subscribeInstallAvailability: h.subscribeInstallAvailability,
}));

import { useParents } from '../hooks/useParents';
import { Settings } from './Settings';

const PARENTS: Parent[] = [
  { id: 'p1', displayName: 'Parent 1' },
  { id: 'p2', displayName: 'Parent 2' },
];

// A 2026 own-row plus an in-year-2027 episode so 2027 is selectable via the
// year switcher's D-09 union without a config row of its own — the case that
// exercises the D-16 inherited-fallback prefill and the carried-forward note.
const YEAR_CONFIGS_2026: YearConfig[] = [
  { id: 'yc2026', year: 2026, perChildLimit: 15, perParentCap: 35 },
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

const ENTRY_2027: Entry = makeEntry({
  id: 'e2027',
  startDate: '2027-02-01',
  endDate: '2027-02-01',
});

// The offline mutation gate (PWA-03). Stub the connectivity signal and
// dispatch the real browser event so useOnlineStatus() picks it up, mirroring
// the convention already established in useOnlineStatus.test.ts.
function setOnline(value: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => value });
  act(() => {
    window.dispatchEvent(new Event(value ? 'online' : 'offline'));
  });
}

/** A tiny sibling consumer of useParents, used only to prove a rename
 *  propagates to every other consumer of the hook (D-17). */
function ParentNameConsumer() {
  const { data } = useParents();
  return <div data-testid="consumer">{data?.[0]?.displayName ?? ''}</div>;
}

/** Surfaces the current route location for navigation assertions (Task 3),
 *  mirroring Overview.flows.test.tsx's LocationDisplay. */
function LocationDisplay() {
  const loc = useLocation();
  return <div data-testid="loc">{loc.pathname + loc.search}</div>;
}

/** Scopes queries to the "Yearly limits" section specifically — Task 3 adds
 *  a second YearSwitcher (Year summary), so an unscoped `getByRole('button',
 *  { name: 'Next year' })` would match two elements. */
function yearlyLimitsSection() {
  const heading = screen.getByRole('heading', { name: 'Yearly limits' });
  return within(heading.closest('section') as HTMLElement);
}

/** Scopes queries to the "Year summary" section (Task 3). */
function yearSummarySection() {
  const heading = screen.getByRole('heading', { name: 'Year summary' });
  return within(heading.closest('section') as HTMLElement);
}

function renderSettings({ withConsumer = false }: { withConsumer?: boolean } = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/settings']}>
        {withConsumer ? <ParentNameConsumer /> : null}
        <LocationDisplay />
        <Settings />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  // Freeze "today" at 2026-06-15 (mirrors Overview.flows.test.tsx) so
  // todayYmd().slice(0, 4) always resolves to the fixture year regardless of
  // the host clock. Only Date is faked, not timers, so testing-library's
  // findBy*/waitFor polling still advances on real timers.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-06-15T12:00:00'));

  for (const fn of [
    h.listEntries,
    h.listParents,
    h.getYearConfig,
    h.listYearConfigs,
    h.upsertYearConfig,
    h.renameParent,
    h.logout,
    h.isIosSafari,
    h.isStandalone,
    h.canInstall,
    h.promptInstall,
    h.subscribeInstallAvailability,
  ]) {
    fn.mockReset();
  }
  h.isIosSafari.mockReturnValue(false);
  h.isStandalone.mockReturnValue(false);
  h.canInstall.mockReturnValue(false);
  h.subscribeInstallAvailability.mockReturnValue(() => {});

  h.store.parents = PARENTS.map((p) => ({ ...p }));
  h.listParents.mockImplementation(async () => h.store.parents.map((p) => ({ ...p })));
  h.renameParent.mockImplementation(async (parentId: string, displayName: unknown) => {
    const updated: Parent = { id: parentId, displayName: String(displayName).trim() };
    const idx = h.store.parents.findIndex((p) => p.id === parentId);
    if (idx !== -1) h.store.parents[idx] = updated;
    return updated;
  });
  h.listEntries.mockResolvedValue([]);
  h.listYearConfigs.mockResolvedValue(YEAR_CONFIGS_2026);
  h.getYearConfig.mockResolvedValue(YEAR_CONFIGS_2026[0]);
  h.upsertYearConfig.mockImplementation(
    async (year: number, input: { perChildLimit: number; perParentCap: number }) => ({
      id: `yc${year}`,
      year,
      ...input,
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  setOnline(true);
});

describe('Settings — screen order (Task 2)', () => {
  it('renders Yearly limits, then Parent names, then the existing sign-out control', async () => {
    renderSettings();

    await screen.findByLabelText('Per-child limit');
    const bodyText = document.body.textContent ?? '';
    expect(bodyText.indexOf('Yearly limits')).toBeLessThan(bodyText.indexOf('Parent names'));
    expect(bodyText.indexOf('Parent names')).toBeLessThan(bodyText.indexOf('Sign out'));
  });
});

describe('Settings — Yearly limits section layout', () => {
  it('renders the year switcher and the two fields with their helper text, in fixed order', async () => {
    renderSettings();

    await screen.findByLabelText('Per-child limit');
    expect(yearlyLimitsSection().getByRole('group', { name: 'Selected year' })).toBeInTheDocument();
    expect(
      screen.getByText('Days each parent can take per child, per year.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Total days each parent can take across all children, per year.'),
    ).toBeInTheDocument();

    const bodyText = document.body.textContent ?? '';
    expect(bodyText.indexOf('Per-child limit')).toBeLessThan(bodyText.indexOf('Overall cap'));
  });

  it('prefills both inputs from the selected year’s config row', async () => {
    renderSettings();

    expect(await screen.findByLabelText('Per-child limit')).toHaveValue(15);
    expect(screen.getByLabelText('Overall cap')).toHaveValue(35);
  });
});

describe('Settings — CONF-04 not-legal-advice disclaimer', () => {
  const DISCLAIMER =
    "These numbers are yours to set. CareShift doesn't give legal advice about how many days you're entitled to.";

  it('renders for a year with its own config row', async () => {
    renderSettings();
    await screen.findByLabelText('Per-child limit');
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();
  });

  it('renders for an inherited year with the same wording', async () => {
    h.listYearConfigs.mockResolvedValue([{ id: 'yc2025', year: 2025, perChildLimit: 10, perParentCap: 20 }]);
    h.getYearConfig.mockResolvedValue(null);

    renderSettings();
    await screen.findByLabelText('Per-child limit');
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();
  });
});

describe('Settings — CONF-03 inherited-year prefill and carried-forward note', () => {
  it('selecting a year with no row of its own prefills from the prior year and shows the carried-forward note', async () => {
    h.listEntries.mockResolvedValue([ENTRY_2027]);
    const user = userEvent.setup();
    renderSettings();

    await screen.findByLabelText('Per-child limit');
    await user.click(yearlyLimitsSection().getByRole('button', { name: 'Next year' }));

    expect(
      await screen.findByText("These are 2026's numbers, carried forward. Save to set 2027's limits."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Per-child limit')).toHaveValue(15);
    expect(screen.getByLabelText('Overall cap')).toHaveValue(35);
  });
});

describe('Settings — Save limits (CONF-01, CONF-02)', () => {
  it('calls the upsert exactly once with the selected year and the two edited numbers; shows Saving… while in flight; then the success banner', async () => {
    const user = userEvent.setup();
    let resolveUpsert: (value: YearConfig) => void = () => {};
    h.upsertYearConfig.mockImplementation(
      () => new Promise<YearConfig>((resolve) => { resolveUpsert = resolve; }),
    );

    renderSettings();
    await screen.findByLabelText('Per-child limit');

    await user.clear(screen.getByLabelText('Per-child limit'));
    await user.type(screen.getByLabelText('Per-child limit'), '12');
    await user.clear(screen.getByLabelText('Overall cap'));
    await user.type(screen.getByLabelText('Overall cap'), '30');
    await user.click(screen.getByRole('button', { name: 'Save limits' }));

    expect(h.upsertYearConfig).toHaveBeenCalledTimes(1);
    expect(h.upsertYearConfig).toHaveBeenCalledWith(2026, { perChildLimit: 12, perParentCap: 30 });
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeInTheDocument();

    resolveUpsert({ id: 'yc2026', year: 2026, perChildLimit: 12, perParentCap: 30 });
    expect(await screen.findByText('Limits saved for 2026.')).toBeInTheDocument();
  });

  it('saving 2027’s limits issues no call referencing 2026', async () => {
    h.listEntries.mockResolvedValue([ENTRY_2027]);
    const user = userEvent.setup();
    renderSettings();

    await screen.findByLabelText('Per-child limit');
    await user.click(yearlyLimitsSection().getByRole('button', { name: 'Next year' }));
    await screen.findByText("These are 2026's numbers, carried forward. Save to set 2027's limits.");

    await user.click(screen.getByRole('button', { name: 'Save limits' }));

    await waitFor(() => expect(h.upsertYearConfig).toHaveBeenCalledTimes(1));
    expect(h.upsertYearConfig).toHaveBeenCalledWith(2027, { perChildLimit: 15, perParentCap: 35 });
    for (const call of h.upsertYearConfig.mock.calls) {
      expect(call[0]).not.toBe(2026);
    }
  });

  it('clearing a number input and saving shows the validation message and calls no mutation', async () => {
    const user = userEvent.setup();
    renderSettings();
    await screen.findByLabelText('Per-child limit');

    await user.clear(screen.getByLabelText('Per-child limit'));
    await user.click(screen.getByRole('button', { name: 'Save limits' }));

    expect(
      await screen.findByText('Enter a whole number from 0 to 366.'),
    ).toBeInTheDocument();
    expect(h.upsertYearConfig).not.toHaveBeenCalled();
  });

  it('a rejected save renders the inline failure message and keeps the edited values', async () => {
    const user = userEvent.setup();
    h.upsertYearConfig.mockRejectedValue(new Error('network down'));

    renderSettings();
    await screen.findByLabelText('Per-child limit');

    await user.clear(screen.getByLabelText('Per-child limit'));
    await user.type(screen.getByLabelText('Per-child limit'), '9');
    await user.click(screen.getByRole('button', { name: 'Save limits' }));

    expect(
      await screen.findByText("Couldn't save. Check your connection and try again."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Per-child limit')).toHaveValue(9);
  });
});

describe('Settings — Parent names section', () => {
  it('renders First parent and Second parent prefilled with the current display names, in row order', async () => {
    renderSettings();

    expect(await screen.findByLabelText('First parent')).toHaveValue('Parent 1');
    expect(screen.getByLabelText('Second parent')).toHaveValue('Parent 2');
  });

  it('Save names calls rename twice, once per parent, and shows the success banner', async () => {
    const user = userEvent.setup();
    renderSettings();

    await user.clear(await screen.findByLabelText('First parent'));
    await user.type(screen.getByLabelText('First parent'), 'Anna');
    await user.clear(screen.getByLabelText('Second parent'));
    await user.type(screen.getByLabelText('Second parent'), 'Ben');
    await user.click(screen.getByRole('button', { name: 'Save names' }));

    await waitFor(() => expect(h.renameParent).toHaveBeenCalledTimes(2));
    expect(h.renameParent).toHaveBeenCalledWith('p1', 'Anna');
    expect(h.renameParent).toHaveBeenCalledWith('p2', 'Ben');
    expect(await screen.findByText('Names updated.')).toBeInTheDocument();
  });

  it('a one-of-two rename failure reverts only the failed field and shows its own error there', async () => {
    h.renameParent.mockImplementation(async (parentId: string, displayName: unknown) => {
      if (parentId === 'p2') throw new Error('save failed');
      const updated: Parent = { id: parentId, displayName: String(displayName).trim() };
      h.store.parents[0] = updated;
      return updated;
    });

    const user = userEvent.setup();
    renderSettings();

    await user.clear(await screen.findByLabelText('First parent'));
    await user.type(screen.getByLabelText('First parent'), 'Anna');
    await user.clear(screen.getByLabelText('Second parent'));
    await user.type(screen.getByLabelText('Second parent'), 'Ben');
    await user.click(screen.getByRole('button', { name: 'Save names' }));

    expect(
      await screen.findByText("Couldn't save. Check your connection and try again."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Second parent')).toHaveValue('Parent 2');
    expect(screen.getByLabelText('First parent')).toHaveValue('Anna');
    expect(screen.queryByText('Names updated.')).not.toBeInTheDocument();
  });

  it('a successful rename propagates to another rendered consumer of useParents', async () => {
    const user = userEvent.setup();
    renderSettings({ withConsumer: true });

    await waitFor(() => expect(screen.getByTestId('consumer')).toHaveTextContent('Parent 1'));

    await user.clear(screen.getByLabelText('First parent'));
    await user.type(screen.getByLabelText('First parent'), 'Annika');
    await user.clear(screen.getByLabelText('Second parent'));
    await user.type(screen.getByLabelText('Second parent'), 'Ben');
    await user.click(screen.getByRole('button', { name: 'Save names' }));

    await waitFor(() => expect(screen.getByTestId('consumer')).toHaveTextContent('Annika'));
  });

  it('emptying a parent-name field and saving shows "Enter a name." for that field only, and calls no rename', async () => {
    const user = userEvent.setup();
    renderSettings();

    await user.clear(await screen.findByLabelText('First parent'));
    await user.click(screen.getByRole('button', { name: 'Save names' }));

    expect(await screen.findByText('Enter a name.')).toBeInTheDocument();
    expect(screen.queryAllByText('Enter a name.')).toHaveLength(1);
    expect(h.renameParent).not.toHaveBeenCalled();
  });
});

describe('Settings — Install app section (D-08, Task 3)', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('Android/desktop, not installed: shows the heading, body and Install app button; clicking it calls promptInstall once', async () => {
    h.canInstall.mockReturnValue(true);
    h.isIosSafari.mockReturnValue(false);
    h.isStandalone.mockReturnValue(false);
    h.promptInstall.mockResolvedValue('accepted');
    const user = userEvent.setup();
    renderSettings();

    await screen.findByLabelText('Per-child limit');
    expect(screen.getByRole('heading', { name: 'Install app' })).toBeInTheDocument();
    expect(
      screen.getByText('Add CareShift to your home screen for quick access.'),
    ).toBeInTheDocument();
    const button = screen.getByRole('button', { name: 'Install app' });
    await user.click(button);
    expect(h.promptInstall).toHaveBeenCalledTimes(1);
  });

  it('iOS Safari, not standalone: shows the heading and body, and no button', async () => {
    h.canInstall.mockReturnValue(false);
    h.isIosSafari.mockReturnValue(true);
    h.isStandalone.mockReturnValue(false);
    renderSettings();

    await screen.findByLabelText('Per-child limit');
    expect(screen.getByRole('heading', { name: 'Install app' })).toBeInTheDocument();
    expect(
      screen.getByText('Tap Share, then "Add to Home Screen" to install CareShift.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();
  });

  it('already installed: shows the heading and confirmation body, and no button', async () => {
    h.canInstall.mockReturnValue(false);
    h.isIosSafari.mockReturnValue(false);
    h.isStandalone.mockReturnValue(true);
    renderSettings();

    await screen.findByLabelText('Per-child limit');
    expect(screen.getByRole('heading', { name: 'Install app' })).toBeInTheDocument();
    expect(screen.getByText('CareShift is installed on this device.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();
  });

  it('renders even when the top banner dismissal flag is set in local storage', async () => {
    localStorage.setItem('careshift.install.dismissed.android', '1');
    h.canInstall.mockReturnValue(true);
    h.isIosSafari.mockReturnValue(false);
    h.isStandalone.mockReturnValue(false);
    renderSettings();

    await screen.findByLabelText('Per-child limit');
    expect(screen.getByRole('heading', { name: 'Install app' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Install app' })).toBeInTheDocument();
  });

  it('section order: Yearly limits, then Parent names, then Install app, then Sign out', async () => {
    h.canInstall.mockReturnValue(true);
    renderSettings();

    await screen.findByLabelText('Per-child limit');
    const bodyText = document.body.textContent ?? '';
    expect(bodyText.indexOf('Yearly limits')).toBeLessThan(bodyText.indexOf('Parent names'));
    expect(bodyText.indexOf('Parent names')).toBeLessThan(bodyText.indexOf('Install app'));
    expect(bodyText.indexOf('Install app')).toBeLessThan(bodyText.indexOf('Sign out'));
  });
});

describe('PWA-03 — offline mutation gate on /settings', () => {
  const OFFLINE_GATE_TEXT = "You're offline — connect to make changes.";

  it('disables Save limits and Save names while offline, showing the gate copy for each section', async () => {
    setOnline(false);
    renderSettings();

    await screen.findByLabelText('Per-child limit');
    expect(screen.getByRole('button', { name: 'Save limits' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save names' })).toBeDisabled();
    expect(screen.getAllByText(OFFLINE_GATE_TEXT)).toHaveLength(2);
  });

  it('does not call upsertYearConfig or renameParent when the disabled controls are activated while offline', async () => {
    setOnline(false);
    const user = userEvent.setup();
    renderSettings();
    await screen.findByLabelText('Per-child limit');

    await user.click(screen.getByRole('button', { name: 'Save limits' }));
    await user.click(screen.getByRole('button', { name: 'Save names' }));

    expect(h.upsertYearConfig).not.toHaveBeenCalled();
    expect(h.renameParent).not.toHaveBeenCalled();
  });

  it('keeps sign-out enabled while offline', async () => {
    setOnline(false);
    renderSettings();
    await screen.findByLabelText('Per-child limit');
    expect(screen.getByRole('button', { name: 'Sign out' })).not.toBeDisabled();
  });

  it('keeps the Install app button enabled while offline', async () => {
    h.canInstall.mockReturnValue(true);
    setOnline(false);
    renderSettings();
    await screen.findByLabelText('Per-child limit');
    expect(screen.getByRole('button', { name: 'Install app' })).not.toBeDisabled();
  });

  it('keeps the year switcher usable while offline', async () => {
    h.listEntries.mockResolvedValue([ENTRY_2027]);
    setOnline(false);
    const user = userEvent.setup();
    renderSettings();
    await screen.findByLabelText('Per-child limit');

    await user.click(yearlyLimitsSection().getByRole('button', { name: 'Next year' }));
    expect(
      await screen.findByText(
        "These are 2026's numbers, carried forward. Save to set 2027's limits.",
      ),
    ).toBeInTheDocument();
  });

  it('enables both save controls and hides the gate copy while online', async () => {
    renderSettings();
    await screen.findByLabelText('Per-child limit');
    expect(screen.getByRole('button', { name: 'Save limits' })).not.toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save names' })).not.toBeDisabled();
    expect(screen.queryByText(OFFLINE_GATE_TEXT)).not.toBeInTheDocument();
  });
});

describe('Settings — Year summary section (EXP-01, Task 3)', () => {
  it('renders the heading, body, a year switcher, and a "View summary" button', async () => {
    renderSettings();

    await screen.findByLabelText('Per-child limit');
    const section = yearSummarySection();
    expect(
      section.getByText("Get a printable summary of a year's sick days for the Krankenkasse."),
    ).toBeInTheDocument();
    expect(section.getByRole('group', { name: 'Selected year' })).toBeInTheDocument();
    expect(section.getByRole('button', { name: 'View summary' })).toBeInTheDocument();
  });

  it('renders with the current year preselected before any query settles', () => {
    h.listEntries.mockReturnValue(new Promise(() => {}));
    h.listParents.mockReturnValue(new Promise(() => {}));
    h.listYearConfigs.mockReturnValue(new Promise(() => {}));
    h.getYearConfig.mockReturnValue(new Promise(() => {}));

    renderSettings();

    const section = yearSummarySection();
    expect(section.getByRole('group', { name: 'Selected year' })).toHaveTextContent('2026');
    expect(section.getByRole('button', { name: 'View summary' })).toBeInTheDocument();
  });

  it('clicking "View summary" navigates to /summary?year={selectedYear}', async () => {
    const user = userEvent.setup();
    renderSettings();

    await screen.findByLabelText('Per-child limit');
    await user.click(yearSummarySection().getByRole('button', { name: 'View summary' }));

    expect(screen.getByTestId('loc')).toHaveTextContent('/summary?year=2026');
  });

  it('stepping the year switcher here does not change the Yearly limits selection', async () => {
    h.listEntries.mockResolvedValue([ENTRY_2027]);
    const user = userEvent.setup();
    renderSettings();

    await screen.findByLabelText('Per-child limit');
    await user.click(yearSummarySection().getByRole('button', { name: 'Next year' }));

    expect(yearSummarySection().getByRole('group', { name: 'Selected year' })).toHaveTextContent(
      '2027',
    );
    expect(
      yearlyLimitsSection().getByRole('group', { name: 'Selected year' }),
    ).toHaveTextContent('2026');
  });

  it('section order: Yearly limits, Parent names, Install app, Year summary, then Sign out', async () => {
    renderSettings();

    await screen.findByLabelText('Per-child limit');
    const bodyText = document.body.textContent ?? '';
    expect(bodyText.indexOf('Yearly limits')).toBeLessThan(bodyText.indexOf('Parent names'));
    expect(bodyText.indexOf('Parent names')).toBeLessThan(bodyText.indexOf('Install app'));
    expect(bodyText.indexOf('Install app')).toBeLessThan(bodyText.indexOf('Year summary'));
    expect(bodyText.indexOf('Year summary')).toBeLessThan(bodyText.indexOf('Sign out'));
  });

  it('keeps "View summary" enabled while offline — pure navigation, not a mutation', async () => {
    setOnline(false);
    renderSettings();

    await screen.findByLabelText('Per-child limit');
    expect(yearSummarySection().getByRole('button', { name: 'View summary' })).not.toBeDisabled();
  });
});
