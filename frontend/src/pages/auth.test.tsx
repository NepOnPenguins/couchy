import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { tokenStorage } from '../auth/tokenStorage';
import i18n from '../i18n';
import { fakeToken, jsonResponse, mockFetch, renderApp, testProfile } from '../test/utils';

describe('Register', () => {
  async function fillForm(password: string, confirmPassword: string) {
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Username'), 'newuser');
    await user.type(screen.getByLabelText('Email'), 'new@example.com');
    await user.type(screen.getByLabelText('Password'), password);
    await user.type(screen.getByLabelText('Confirm password'), confirmPassword);
    await user.click(screen.getByRole('button', { name: 'Create account' }));
  }

  it('does not submit when the passwords do not match', async () => {
    const fetchMock = mockFetch(() => jsonResponse(500));
    renderApp('/register');

    await fillForm('correct-horse', 'correct-hors');

    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();
    expect(screen.getByLabelText('Confirm password')).toHaveAttribute('aria-invalid', 'true');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('registers, stores the token and goes to profile creation', async () => {
    const token = fakeToken('newuser');
    const fetchMock = mockFetch((path) => {
      if (path === '/api/v1/auth/register') return jsonResponse(200, { token });
      if (path === '/api/v1/profiles/me') return jsonResponse(404, { message: 'Profile must be created first' });
      return jsonResponse(500);
    });
    const { router } = renderApp('/register');

    await fillForm('correct-horse', 'correct-horse');

    await waitFor(() => expect(router.state.location.pathname).toBe('/profile/create'));
    expect(tokenStorage.get()).toBe(token);
    const [, init] = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/auth/register'))!;
    // The confirmation is checked here and never sent to the backend.
    expect(JSON.parse(String(init?.body))).toEqual({
      username: 'newuser',
      email: 'new@example.com',
      password: 'correct-horse',
    });
  });

  it('shows a taken username next to the field', async () => {
    mockFetch(() => jsonResponse(409, { message: 'username is taken' }));
    renderApp('/register');

    await fillForm('correct-horse', 'correct-horse');

    expect(await screen.findByText('This username is already taken.')).toBeInTheDocument();
  });
});

describe('Login', () => {
  it('shows an error for a wrong username or password', async () => {
    mockFetch(() => jsonResponse(401, { message: 'Invalid username or password' }));
    const user = userEvent.setup();
    renderApp('/login');

    await user.type(screen.getByLabelText('Username'), 'someone');
    await user.type(screen.getByLabelText('Password'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Username or password is incorrect.');
    expect(tokenStorage.get()).toBeNull();
  });

  it('links to Register', () => {
    mockFetch(() => jsonResponse(500));
    renderApp('/login');

    expect(screen.getByText('Not a member yet?')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Join us' })).toHaveAttribute('href', '/register');
  });

  it('returns to the page the user wanted after logging in', async () => {
    const token = fakeToken('traveler');
    mockFetch((path) => {
      if (path === '/api/v1/auth/login') return jsonResponse(200, { token });
      if (path === '/api/v1/profiles/me') return jsonResponse(200, testProfile());
      return jsonResponse(500);
    });
    const user = userEvent.setup();
    const { router } = renderApp('/dashboard');

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    await user.type(screen.getByLabelText('Username'), 'traveler');
    await user.type(screen.getByLabelText('Password'), 'secret-password');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard'));
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
  });
});

describe('Profile gate', () => {
  it('blocks signed-in users without a profile and offers to create one', async () => {
    mockFetch((path) =>
      path === '/api/v1/profiles/me'
        ? jsonResponse(404, { message: 'Profile must be created first' })
        : jsonResponse(500),
    );
    renderApp('/messages', { token: fakeToken() });

    expect(await screen.findByRole('heading', { name: 'Create your profile first' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Create my profile' })).toHaveAttribute('href', '/profile/create');
    expect(screen.queryByRole('heading', { name: 'Messages' })).not.toBeInTheDocument();
  });

  it('sends users without a profile from the dashboard straight to profile creation', async () => {
    mockFetch((path) => (path === '/api/v1/profiles/me' ? jsonResponse(404) : jsonResponse(500)));
    const { router } = renderApp('/dashboard', { token: fakeToken() });

    await waitFor(() => expect(router.state.location.pathname).toBe('/profile/create'));
    expect(await screen.findByRole('heading', { level: 1, name: 'Create your profile' })).toBeInTheDocument();
  });

  it('sends the user to Login when the token is rejected', async () => {
    mockFetch(() => jsonResponse(401));
    const { router } = renderApp('/dashboard', { token: fakeToken() });

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(await screen.findByText('Your session has ended. Please log in again.')).toBeInTheDocument();
    expect(tokenStorage.get()).toBeNull();
  });
});

describe('Log out', () => {
  it('goes to the start page, not to Login, even from a protected page', async () => {
    mockFetch((path) =>
      path === '/api/v1/profiles/me' ? jsonResponse(200, testProfile()) : jsonResponse(500),
    );
    const user = userEvent.setup();
    const { router } = renderApp('/dashboard', { token: fakeToken('traveler') });

    await screen.findByRole('heading', { name: 'Dashboard' });
    await user.click(screen.getByRole('button', { name: 'Account menu' }));
    await user.click(screen.getByRole('button', { name: 'Log out' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(tokenStorage.get()).toBeNull();
    expect(screen.getByRole('link', { name: 'Log in' })).toBeInTheDocument();
  });
});

describe('Language switch', () => {
  it('switches the whole page between English and Turkish', async () => {
    mockFetch(() => jsonResponse(500));
    const user = userEvent.setup();
    renderApp('/login');

    await user.click(screen.getByRole('button', { name: 'Türkçe' }));

    expect(screen.getByRole('heading', { name: 'Giriş yap' })).toBeInTheDocument();
    expect(screen.getByText('Henüz üye değil misin?')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('tr');
    expect(i18n.language).toBe('tr');
  });
});
