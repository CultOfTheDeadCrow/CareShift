import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Toast } from './Toast';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Toast', () => {
  it('renders its message and a Check icon inside a role=status aria-live=polite element', () => {
    render(<Toast message="Hello there" onDismiss={() => {}} />);

    const region = screen.getByRole('status');
    expect(region).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByText('Hello there')).toBeInTheDocument();
    expect(region.querySelector('svg')).toBeInTheDocument();
  });

  it('carries data-role="app-banner" so YearSummary\'s @media print rule hides it (WR-01)', () => {
    render(<Toast message="Hello there" onDismiss={() => {}} />);

    expect(screen.getByRole('status')).toHaveAttribute('data-role', 'app-banner');
  });

  it('calls onDismiss exactly once after 4000ms of fake time', () => {
    const onDismiss = vi.fn();
    render(<Toast message="Hi" onDismiss={onDismiss} />);

    vi.advanceTimersByTime(3999);
    expect(onDismiss).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('calls onDismiss when the card is clicked before the timer elapses, and the timer does not then fire a second call', () => {
    const onDismiss = vi.fn();
    render(<Toast message="Hi" onDismiss={onDismiss} />);

    screen.getByRole('status').click();
    expect(onDismiss).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(5000);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('honours a custom duration prop', () => {
    const onDismiss = vi.fn();
    render(<Toast message="Hi" onDismiss={onDismiss} duration={1000} />);

    vi.advanceTimersByTime(999);
    expect(onDismiss).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
