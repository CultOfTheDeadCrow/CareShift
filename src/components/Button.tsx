import type { ButtonHTMLAttributes, ReactNode } from 'react';

import styles from './Button.module.css';

type Variant = 'primary' | 'secondary' | 'destructive';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  /** Stretch to the full width of the container. */
  fullWidth?: boolean;
  /**
   * Request is outstanding: the button is disabled and shows `inFlightLabel`
   * (falling back to its children) so the label communicates progress
   * without a full-screen spinner.
   */
  inFlight?: boolean;
  inFlightLabel?: ReactNode;
}

export function Button({
  variant = 'primary',
  fullWidth = false,
  inFlight = false,
  inFlightLabel,
  disabled,
  children,
  className,
  type = 'button',
  ...rest
}: ButtonProps) {
  const classes = [
    styles.button,
    styles[variant],
    fullWidth ? styles.fullWidth : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled || inFlight}
      aria-busy={inFlight || undefined}
      {...rest}
    >
      {inFlight ? (inFlightLabel ?? children) : children}
    </button>
  );
}
