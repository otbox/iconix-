import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from './App.js';

describe('App', () => {
  it('renders the welcome heading and both action buttons', () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { name: 'Welcome to Tauri + React' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Greet' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Call local API' }),
    ).toBeInTheDocument();
  });
});
