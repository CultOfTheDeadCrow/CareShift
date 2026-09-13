import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

interface FakeBeforeInstallPromptEvent extends Event {
  preventDefault: () => void;
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function makeEvent(outcome: 'accepted' | 'dismissed'): {
  event: FakeBeforeInstallPromptEvent;
  preventDefault: ReturnType<typeof vi.fn>;
  prompt: ReturnType<typeof vi.fn>;
} {
  const preventDefault = vi.fn();
  const prompt = vi.fn().mockResolvedValue(undefined);
  const event = new Event('beforeinstallprompt') as unknown as FakeBeforeInstallPromptEvent;
  Object.assign(event, {
    preventDefault,
    prompt,
    userChoice: Promise.resolve({ outcome }),
  });
  return { event, preventDefault, prompt };
}

describe('installPrompt (module singleton)', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.resetModules();
  });

  it('before any event, canInstall is false and promptInstall resolves to unavailable without throwing', async () => {
    const { canInstall, promptInstall } = await import('./installPrompt');
    expect(canInstall()).toBe(false);
    await expect(promptInstall()).resolves.toBe('unavailable');
  });

  it('dispatching the event calls preventDefault and flips canInstall to true', async () => {
    const { canInstall } = await import('./installPrompt');
    const { event, preventDefault } = makeEvent('accepted');

    window.dispatchEvent(event);

    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(canInstall()).toBe(true);
  });

  it('notifies a subscriber when the event arrives, and unsubscribe stops further notifications', async () => {
    const { subscribeInstallAvailability } = await import('./installPrompt');
    const listener = vi.fn();
    const unsubscribe = subscribeInstallAvailability(listener);

    const { event: firstEvent } = makeEvent('accepted');
    window.dispatchEvent(firstEvent);
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();

    const { event: secondEvent } = makeEvent('accepted');
    window.dispatchEvent(secondEvent);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('promptInstall calls prompt(), resolves to the userChoice outcome, and canInstall is false afterwards (single-use)', async () => {
    const { canInstall, promptInstall } = await import('./installPrompt');
    const { event, prompt } = makeEvent('accepted');
    window.dispatchEvent(event);

    expect(canInstall()).toBe(true);
    const outcome = await promptInstall();

    expect(prompt).toHaveBeenCalledTimes(1);
    expect(outcome).toBe('accepted');
    expect(canInstall()).toBe(false);
  });

  it('promptInstall resolves to a dismissed outcome without throwing', async () => {
    const { promptInstall } = await import('./installPrompt');
    const { event } = makeEvent('dismissed');
    window.dispatchEvent(event);

    await expect(promptInstall()).resolves.toBe('dismissed');
  });
});
