import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { THEME_STORAGE_KEY } from '../theme/theme';
import { fakeToken, jsonResponse, mockFetch, renderApp, testProfile } from '../test/utils';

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
      path === '/api/v1/profiles/me' ? jsonResponse(200, testProfile()) : jsonResponse(200, []),
    );
    renderApp('/', { token: fakeToken('traveler') });

    expect(await screen.findByRole('button', { name: 'Account menu' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Couchy' })).toHaveAttribute('href', '/dashboard');
  });

  it('shows the app links, notifications and account menu to signed-in users', async () => {
    mockFetch((path) => (path === '/api/v1/profiles/me' ? jsonResponse(200, testProfile()) : jsonResponse(200, [])));
    const user = userEvent.setup();
    renderApp('/about', { token: fakeToken('traveler') });

    const app = screen.getByRole('navigation', { name: 'App' });
    expect(within(app).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/dashboard');
    expect(within(app).getByRole('link', { name: 'Messages' })).toHaveAttribute('href', '/messages');
    expect(within(app).getByRole('link', { name: 'Search' })).toHaveAttribute('href', '/search');
    expect(screen.queryByRole('link', { name: 'Log in' })).not.toBeInTheDocument();

    // [mock] notifications: three unread, then read after "Mark all as read".
    const bell = await screen.findByRole('button', { name: 'Notifications, 3 unread' });
    await user.click(bell);
    expect(bell).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Welcome to Couchy!')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mark all as read' }));
    expect(screen.getByRole('button', { name: 'Notifications' })).toBeInTheDocument();

    // The account menu closes with Escape.
    const account = screen.getByRole('button', { name: 'Account menu' });
    await user.click(account);
    expect(screen.getByRole('link', { name: 'Account settings' })).toHaveAttribute('href', '/settings');
    await user.keyboard('{Escape}');
    expect(account).toHaveAttribute('aria-expanded', 'false');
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
