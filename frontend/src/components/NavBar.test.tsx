import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { THEME_STORAGE_KEY } from '../theme/theme';
import { fakeToken, jsonResponse, mockFetch, renderApp } from '../test/utils';

afterEach(() => {
  delete document.documentElement.dataset.theme;
});

describe('Navigation bar', () => {
  it('shows the visitor links: Couchy, About us, Log in, Sign up', () => {
    mockFetch(() => jsonResponse(500));
    renderApp('/');

    const header = screen.getByRole('banner');
    expect(within(header).getByRole('link', { name: 'Couchy' })).toHaveAttribute('href', '/');
    expect(within(header).getByRole('link', { name: 'About us' })).toHaveAttribute('href', '/about');
    expect(within(header).getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
    expect(within(header).getByRole('link', { name: 'Sign up' })).toHaveAttribute('href', '/register');
    expect(within(header).getAllByRole('link')).toHaveLength(4);
  });

  it('sends signed-in users from the wordmark to their dashboard', async () => {
    mockFetch((path) =>
      path === '/api/v1/profiles/me' ? jsonResponse(200, { profileId: 1, username: 'traveler' }) : jsonResponse(200, []),
    );
    renderApp('/', { token: fakeToken('traveler') });

    expect(await screen.findByRole('button', { name: 'Log out' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Couchy' })).toHaveAttribute('href', '/dashboard');
  });
});

describe('Theme toggle', () => {
  it('switches between light and dark and remembers the choice', async () => {
    mockFetch(() => jsonResponse(500));
    document.documentElement.dataset.theme = 'light';
    const user = userEvent.setup();
    renderApp('/');

    const toggle = screen.getByRole('button', { name: 'Dark mode' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');

    await user.click(toggle);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    await user.click(toggle);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('starts with the theme already applied by index.html', () => {
    mockFetch(() => jsonResponse(500));
    document.documentElement.dataset.theme = 'dark';
    renderApp('/');

    expect(screen.getByRole('button', { name: 'Dark mode' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('is labelled in the current language', async () => {
    mockFetch(() => jsonResponse(500));
    const user = userEvent.setup();
    renderApp('/');

    await user.click(screen.getByRole('button', { name: 'Türkçe' }));

    expect(screen.getByRole('button', { name: 'Karanlık mod' })).toBeInTheDocument();
  });
});
