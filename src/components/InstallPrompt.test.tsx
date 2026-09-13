import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  isIosSafari: vi.fn(),
  isStandalone: vi.fn(),
  canInstall: vi.fn(),
  promptInstall: vi.fn(),
  subscribeInstallAvailability: vi.fn(),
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

import { InstallPrompt } from './InstallPrompt';

const ANDROID_TEXT = 'Install CareShift on your home screen for quick access.';
const IOS_TEXT = 'Install CareShift: tap Share, then "Add to Home Screen."';

beforeEach(() => {
  localStorage.clear();
  h.isIosSafari.mockReset();
  h.isStandalone.mockReset();
  h.canInstall.mockReset();
  h.promptInstall.mockReset();
  h.subscribeInstallAvailability.mockReset();
  h.subscribeInstallAvailability.mockReturnValue(() => {});
});

afterEach(() => {
  localStorage.clear();
});

function setPlatform({
  canInstall = false,
  ios = false,
  standalone = false,
}: {
  canInstall?: boolean;
  ios?: boolean;
  standalone?: boolean;
}) {
  h.canInstall.mockReturnValue(canInstall);
  h.isIosSafari.mockReturnValue(ios);
  h.isStandalone.mockReturnValue(standalone);
}

describe('InstallPrompt — Android/desktop path', () => {
  it('shows the Android text and an Install app button, and not the iOS text', () => {
    setPlatform({ canInstall: true, ios: false, standalone: false });
    render(<InstallPrompt />);

    expect(screen.getByText(ANDROID_TEXT)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Install app' })).toBeInTheDocument();
    expect(screen.queryByText(IOS_TEXT)).not.toBeInTheDocument();
  });
});

describe('InstallPrompt — iOS path', () => {
  it('shows the iOS instructional text and no Install app button', () => {
    setPlatform({ canInstall: false, ios: true, standalone: false });
    render(<InstallPrompt />);

    expect(screen.getByText(IOS_TEXT)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Install app' })).not.toBeInTheDocument();
  });
});

describe('InstallPrompt — already installed', () => {
  it('renders nothing when standalone, on the Android-eligible branch', () => {
    setPlatform({ canInstall: true, ios: false, standalone: true });
    const { container } = render(<InstallPrompt />);
    expect(container.firstChild).toBeNull();
  });

  it('renders nothing when standalone, on the iOS-eligible branch', () => {
    setPlatform({ canInstall: false, ios: true, standalone: true });
    const { container } = render(<InstallPrompt />);
    expect(container.firstChild).toBeNull();
  });
});

describe('InstallPrompt — neither platform eligible', () => {
  it('renders nothing', () => {
    setPlatform({ canInstall: false, ios: false, standalone: false });
    const { container } = render(<InstallPrompt />);
    expect(container.firstChild).toBeNull();
  });
});

describe('InstallPrompt — Install app button', () => {
  it('calls promptInstall once and closes the banner for an accepted outcome', async () => {
    setPlatform({ canInstall: true, ios: false, standalone: false });
    h.promptInstall.mockResolvedValue('accepted');
    const user = userEvent.setup();
    render(<InstallPrompt />);

    await user.click(screen.getByRole('button', { name: 'Install app' }));

    expect(h.promptInstall).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(ANDROID_TEXT)).not.toBeInTheDocument();
  });

  it('calls promptInstall once and closes the banner for a dismissed outcome, with no error shown', async () => {
    setPlatform({ canInstall: true, ios: false, standalone: false });
    h.promptInstall.mockResolvedValue('dismissed');
    const user = userEvent.setup();
    render(<InstallPrompt />);

    await user.click(screen.getByRole('button', { name: 'Install app' }));

    expect(h.promptInstall).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(ANDROID_TEXT)).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('InstallPrompt — dismiss control', () => {
  it('clicking Dismiss hides the banner, and a fresh instance still renders nothing', () => {
    setPlatform({ canInstall: true, ios: false, standalone: false });
    const { container, unmount } = render(<InstallPrompt />);

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText(ANDROID_TEXT)).not.toBeInTheDocument();

    unmount();
    const second = render(<InstallPrompt />);
    expect(second.container.firstChild).toBeNull();
    container.remove();
  });

  it('the Android dismissal and the iOS dismissal use different storage keys', () => {
    setPlatform({ canInstall: true, ios: false, standalone: false });
    const { unmount } = render(<InstallPrompt />);
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    unmount();

    setPlatform({ canInstall: false, ios: true, standalone: false });
    render(<InstallPrompt />);
    expect(screen.getByText(IOS_TEXT)).toBeInTheDocument();
  });
});
