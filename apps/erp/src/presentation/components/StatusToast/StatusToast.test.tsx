import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StatusToast } from './StatusToast.js';

afterEach(() => {
  vi.useRealTimers();
});

describe('StatusToast', () => {
  it('some sozinho, e um aviso repetido reinicia o tempo', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    const { rerender } = render(
      <StatusToast
        message={{ id: 1, text: 'Produto cadastrado' }}
        onDismiss={onDismiss}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Produto cadastrado');

    act(() => vi.advanceTimersByTime(3000));
    rerender(
      <StatusToast
        message={{ id: 2, text: 'Produto cadastrado' }}
        onDismiss={onDismiss}
      />,
    );
    act(() => vi.advanceTimersByTime(3000));
    expect(onDismiss).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(1000));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
