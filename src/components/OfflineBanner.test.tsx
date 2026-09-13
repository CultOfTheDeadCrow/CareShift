// Rendered-flow test for the app-wide offline/staleness banner (D-01/D-02/D-03).
// The PocketBase layer is mocked at the src/api/ seam, the same convention
// Overview.flows.test.tsx uses; components are wrapped in the app's real
// providers (a test QueryClient + MemoryRouter).
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  listEntries: vi.fn(),
  listChildren: vi.fn(),
  listParents: vi.fn(),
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
  getYearConfig: vi.fn(),
  listYearConfigs: h.listYearConfigs,
  upsertYearConfig: vi.fn(),
  renameParent: vi.fn(),
}));

import { entriesQueryKey } from '../hooks/useEntries';
import { childrenQueryKey } from '../hooks/useChildren';
import { parentsQueryKey } from '../hooks/useParents';
import { yearConfigsQueryKey } from '../hooks/useYearConfigs';
import { OfflineBanner } from './OfflineBanner';

const NOW = new Date('2026-09-13T12:00:00Z').getTime();
const MINUTE = 60 * 1000;

function stubOnline(value: boolean) {
  Object.defineProperty(navigator, 'onLine', {
    configurable: true,
    get: () => value,
  });
}

function renderBanner(client: QueryClient) {
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <OfflineBanner />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

function makeClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  for (const fn of [h.listEntries, h.listChildren, h.listParents, h.listYearConfigs]) {
    fn.mockReset();
    // Hang forever — a background refetch must never overwrite the seeded
    // dataUpdatedAt timestamps this test asserts on.
    fn.mockReturnValue(new Promise(() => {}));
  }
});

afterEach(() => {
  vi.useRealTimers();
  stubOnline(true);
});

describe('OfflineBanner (D-01/D-02/D-03)', () => {
  it('renders nothing while online', () => {
    stubOnline(true);
    const client = makeClient();
    const { container } = renderBanner(client);
    expect(container.firstChild).toBeNull();
  });

  it('offline with settled queries shows the phrase built from the OLDEST dataUpdatedAt, not the newest', () => {
    stubOnline(false);
    const client = makeClient();
    client.setQueryData(entriesQueryKey, [], { updatedAt: NOW - 2 * MINUTE });
    client.setQueryData(childrenQueryKey, [], { updatedAt: NOW - 40 * MINUTE });
    client.setQueryData(parentsQueryKey, [], { updatedAt: NOW - 5 * MINUTE });
    client.setQueryData(yearConfigsQueryKey, [], { updatedAt: NOW - 10 * MINUTE });

    renderBanner(client);

    expect(screen.getByText(/You're offline — last synced/)).toBeInTheDocument();
    expect(screen.getByText(/40 minutes/)).toBeInTheDocument();
    expect(screen.queryByText(/2 minutes/)).not.toBeInTheDocument();
  });

  it('offline with every query never resolved shows the "nothing synced yet" copy with no expand affordance', () => {
    stubOnline(false);
    const client = makeClient();

    renderBanner(client);

    expect(screen.getByText("You're offline — nothing synced yet.")).toBeInTheDocument();
    expect(screen.queryByRole('button', { expanded: true })).not.toBeInTheDocument();
    expect(document.querySelector('[aria-expanded]')).toBeNull();
  });

  it('tapping the banner reveals the exact-time line and toggles aria-expanded', async () => {
    stubOnline(false);
    const client = makeClient();
    client.setQueryData(entriesQueryKey, [], { updatedAt: NOW - 4 * MINUTE });
    client.setQueryData(childrenQueryKey, [], { updatedAt: NOW - 4 * MINUTE });
    client.setQueryData(parentsQueryKey, [], { updatedAt: NOW - 4 * MINUTE });
    client.setQueryData(yearConfigsQueryKey, [], { updatedAt: NOW - 4 * MINUTE });

    renderBanner(client);

    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const toggle = screen.getByRole('button', { expanded: false });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/^Synced /)).toBeInTheDocument();

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText(/^Synced /)).not.toBeInTheDocument();
  });

  it('unmounts the instant navigator.onLine flips true, with no "back online" element ever appearing', () => {
    stubOnline(false);
    const client = makeClient();
    client.setQueryData(entriesQueryKey, [], { updatedAt: NOW - 4 * MINUTE });
    client.setQueryData(childrenQueryKey, [], { updatedAt: NOW - 4 * MINUTE });
    client.setQueryData(parentsQueryKey, [], { updatedAt: NOW - 4 * MINUTE });
    client.setQueryData(yearConfigsQueryKey, [], { updatedAt: NOW - 4 * MINUTE });

    const { container } = renderBanner(client);
    expect(screen.getByText(/You're offline/)).toBeInTheDocument();

    stubOnline(true);
    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    expect(container.firstChild).toBeNull();
    expect(screen.queryByText(/back online/i)).not.toBeInTheDocument();
  });
});
