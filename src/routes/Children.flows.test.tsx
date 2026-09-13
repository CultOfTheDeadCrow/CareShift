// Rendered-flow component tests for the /children screen's offline mutation
// gate (PWA-03). The PocketBase layer is mocked at the src/api/ seam,
// following the same convention as Log.flows.test.tsx/History.flows.test.tsx.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Child } from '../api/types';

const h = vi.hoisted(() => ({
  listChildren: vi.fn(),
  createChild: vi.fn(),
  updateChild: vi.fn(),
  archiveChild: vi.fn(),
  restoreChild: vi.fn(),
}));

vi.mock('../api/children', () => ({
  listChildren: h.listChildren,
  createChild: h.createChild,
  updateChild: h.updateChild,
  archiveChild: h.archiveChild,
  restoreChild: h.restoreChild,
}));

import { Children } from './Children';

const OFFLINE_GATE_TEXT = "You're offline — connect to make changes.";

const CHILDREN: Child[] = [
  {
    id: 'c1',
    name: 'Mila',
    birthDate: null,
    archivedAt: null,
    createdAt: '2026-01-01 00:00:00.000Z',
    updatedAt: '2026-01-01 00:00:00.000Z',
  },
];

// The offline mutation gate (PWA-03). Stub the connectivity signal and
// dispatch the real browser event so useOnlineStatus() picks it up, mirroring
// the convention already established in useOnlineStatus.test.ts.
function setOnline(value: boolean) {
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => value });
  act(() => {
    window.dispatchEvent(new Event(value ? 'online' : 'offline'));
  });
}

function renderChildren() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/children']}>
        <Children />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  for (const fn of [h.listChildren, h.createChild, h.updateChild, h.archiveChild, h.restoreChild]) {
    fn.mockReset();
  }
  h.listChildren.mockResolvedValue(CHILDREN.map((c) => ({ ...c })));
  h.createChild.mockResolvedValue({ ...CHILDREN[0], id: 'new1', name: 'Ben' });
  h.updateChild.mockResolvedValue({ ...CHILDREN[0], name: 'Milla' });
  h.archiveChild.mockResolvedValue({ ...CHILDREN[0], archivedAt: '2026-06-01' });
});

afterEach(() => {
  setOnline(true);
});

describe('PWA-03 — offline mutation gate on /children', () => {
  it('disables the add-child submit control and shows the gate copy while offline', async () => {
    setOnline(false);
    const user = userEvent.setup();
    renderChildren();

    await user.click(await screen.findByRole('button', { name: 'Add child' }));
    const submit = screen.getByRole('button', { name: 'Add child' });
    expect(submit).toBeDisabled();
    expect(screen.getByText(OFFLINE_GATE_TEXT)).toBeInTheDocument();
  });

  it('does not call createChild when the disabled add-child submit is activated while offline', async () => {
    setOnline(false);
    const user = userEvent.setup();
    renderChildren();

    await user.click(await screen.findByRole('button', { name: 'Add child' }));
    await user.type(screen.getByLabelText('Name'), 'Ben');
    await user.click(screen.getByRole('button', { name: 'Add child' }));
    expect(h.createChild).not.toHaveBeenCalled();
  });

  it('keeps the child-name input typable while offline', async () => {
    setOnline(false);
    const user = userEvent.setup();
    renderChildren();

    await user.click(await screen.findByRole('button', { name: 'Add child' }));
    const nameInput = screen.getByLabelText('Name');
    await user.type(nameInput, 'Ben');
    expect(nameInput).toHaveValue('Ben');
  });

  it('disables the edit-save control and shows the gate copy while offline', async () => {
    setOnline(false);
    const user = userEvent.setup();
    renderChildren();

    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    const save = screen.getByRole('button', { name: 'Save changes' });
    expect(save).toBeDisabled();
    expect(screen.getByText(OFFLINE_GATE_TEXT)).toBeInTheDocument();
  });

  it('does not call updateChild when the disabled edit-save control is activated while offline', async () => {
    setOnline(false);
    const user = userEvent.setup();
    renderChildren();

    await user.click(await screen.findByRole('button', { name: 'Edit' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(h.updateChild).not.toHaveBeenCalled();
  });

  it('disables the archive confirm action and shows the gate copy while offline', async () => {
    setOnline(false);
    const user = userEvent.setup();
    renderChildren();

    await user.click(await screen.findByRole('button', { name: 'Archive Mila' }));
    await screen.findByText('Archive Mila?');
    const confirm = screen.getByRole('button', { name: 'Archive' });
    expect(confirm).toBeDisabled();
    expect(screen.getByText(OFFLINE_GATE_TEXT)).toBeInTheDocument();
  });

  it('does not call archiveChild when the disabled archive confirm is activated while offline', async () => {
    setOnline(false);
    const user = userEvent.setup();
    renderChildren();

    await user.click(await screen.findByRole('button', { name: 'Archive Mila' }));
    await screen.findByText('Archive Mila?');
    await user.click(screen.getByRole('button', { name: 'Archive' }));
    expect(h.archiveChild).not.toHaveBeenCalled();
  });

  it('enables all three controls and hides the gate copy while online', async () => {
    const user = userEvent.setup();
    renderChildren();

    await user.click(await screen.findByRole('button', { name: 'Add child' }));
    expect(screen.getByRole('button', { name: 'Add child' })).not.toBeDisabled();
    expect(screen.queryByText(OFFLINE_GATE_TEXT)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByRole('button', { name: 'Save changes' })).not.toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await user.click(screen.getByRole('button', { name: 'Archive Mila' }));
    await screen.findByText('Archive Mila?');
    expect(screen.getByRole('button', { name: 'Archive' })).not.toBeDisabled();
    expect(screen.queryByText(OFFLINE_GATE_TEXT)).not.toBeInTheDocument();
  });
});
