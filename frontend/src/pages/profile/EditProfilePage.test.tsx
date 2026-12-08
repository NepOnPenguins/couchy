import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { ProfileResponse } from '../../api/types';
import { fakeToken, jsonResponse, mockFetch, renderApp, testProfile } from '../../test/utils';

const ABOUT = 'Kadıköy local who loves ferries, simit and showing travelers around.';

function savedProfile(overrides: Partial<ProfileResponse> = {}): ProfileResponse {
  return testProfile({
    about: ABOUT,
    pronouns: 'xe/xem',
    gender: null,
    languages: 'Turkish, Kurdish (Gorani)',
    location: { city: 'Izmir', district: 'Karşıyaka', country: 'Turkey', latitude: 38.5, longitude: 27.1, approxRadiusMeters: 3000 },
    homeDetails: {
      maxGuests: 2,
      sleepingArrangement: 'COUCH',
      houseRules: 'Shoes off, please.',
      hasWifi: true,
      hasKitchen: false,
      hasWashingMachine: null,
      hasHeating: null,
      hasAirConditioning: null,
      hasBathroom: null,
      petsAllowed: false,
      smokingAllowed: false,
    },
    ...overrides,
  });
}

interface Sent {
  about?: unknown;
  home?: unknown;
}

/** The API with a saved profile, plus the Photon reverse lookup used by a map click. */
function mockBackend(profile: ProfileResponse = savedProfile(), sent: Sent = {}, aboutStatus = 200) {
  return mockFetch((path, init) => {
    if (path === '/api/v1/profiles/me') return jsonResponse(200, profile);
    if (path === '/api/v1/profiles/edit/about' && init.method === 'PATCH') {
      sent.about = JSON.parse(String(init.body));
      return aboutStatus === 200
        ? jsonResponse(200, { message: 'profile updated successfully' })
        : jsonResponse(aboutStatus, { message: 'About must contain at most 500 words' });
    }
    if (path === '/api/v1/profiles/edit/home' && init.method === 'PATCH') {
      sent.home = JSON.parse(String(init.body));
      return jsonResponse(200, { message: 'profile updated successfully' });
    }
    if (path.startsWith('/reverse?')) {
      return jsonResponse(200, {
        features: [
          {
            geometry: { coordinates: [13.4, 52.5] },
            properties: { type: 'house', name: 'Some building', district: 'Kreuzberg', city: 'Berlin', country: 'Germany' },
          },
        ],
      });
    }
    return jsonResponse(200, []);
  });
}

describe('Edit profile', () => {
  it('loads the saved profile into the About tab and saves it', async () => {
    const sent: Sent = {};
    mockBackend(savedProfile(), sent);
    const user = userEvent.setup();
    renderApp('/profile/edit', { token: fakeToken('deniz') });

    const aboutTab = await screen.findByRole('tab', { name: 'Edit about' });
    expect(aboutTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('First name')).toHaveValue('Deniz');
    expect(screen.getByLabelText('Gender')).toHaveValue('prefer-not');
    expect(screen.getByLabelText('Pronouns')).toHaveValue('custom');
    expect(screen.getByLabelText('Your pronouns')).toHaveValue('xe/xem');
    expect(screen.getByText('Kurdish (Gorani)', { selector: '.tag' })).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Last name'));
    await user.type(screen.getByLabelText('Last name'), 'Yılmaz');
    await user.click(screen.getByRole('button', { name: 'Save about' }));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved. Your profile is up to date.'));
    expect(sent.about).toEqual({
      firstName: 'Deniz',
      lastName: 'Yılmaz',
      about: ABOUT,
      gender: '',
      pronouns: 'xe/xem',
      languages: 'Turkish, Kurdish (Gorani)',
    });
  });

  it('shows why the server did not save', async () => {
    mockBackend(savedProfile(), {}, 400);
    const user = userEvent.setup();
    renderApp('/profile/edit', { token: fakeToken('deniz') });

    await user.click(await screen.findByRole('button', { name: 'Save about' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not saved: About must contain at most 500 words');
  });

  it('switches tabs with a click or the arrow keys and keeps what was typed', async () => {
    mockBackend();
    const user = userEvent.setup();
    const { router } = renderApp('/profile/edit', { token: fakeToken('deniz') });

    await user.type(await screen.findByLabelText('First name'), 'a');
    await user.click(screen.getByRole('tab', { name: 'Edit home details' }));

    expect(router.state.location.search).toBe('?tab=home');
    expect(screen.getByRole('tab', { name: 'Edit home details' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByLabelText('How many guests can stay?')).toHaveValue(2);
    expect(screen.getByRole('radio', { name: /Couch/ })).toBeChecked();

    await user.keyboard('{ArrowLeft}');
    expect(screen.getByRole('tab', { name: 'Edit about' })).toHaveFocus();
    expect(screen.getByLabelText('First name')).toHaveValue('Deniza');
  });

  it('saves home details without sending the saved place again', async () => {
    const sent: Sent = {};
    mockBackend(savedProfile(), sent);
    const user = userEvent.setup();
    renderApp('/profile/edit?tab=home', { token: fakeToken('deniz') });

    const panel = await screen.findByRole('tabpanel', { name: 'Edit home details' });
    expect(within(panel).getByText('Karşıyaka, Izmir, Turkey')).toBeInTheDocument();
    await user.click(within(panel).getByRole('button', { name: 'One guest more' }));
    await user.click(within(panel).getByRole('checkbox', { name: 'Kitchen' }));
    await user.clear(within(panel).getByLabelText('Anything else guests should know?'));
    await user.click(within(panel).getByRole('button', { name: 'Save home details' }));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved.'));
    expect(sent.home).toEqual({
      hostingStatus: 'CAN_HOST',
      meetingStatus: 'CAN_MEET',
      homeDetails: {
        maxGuests: 3,
        sleepingArrangement: 'COUCH',
        houseRules: '',
        hasWifi: true,
        hasKitchen: true,
        hasWashingMachine: false,
        hasHeating: false,
        hasAirConditioning: false,
        hasBathroom: false,
        petsAllowed: false,
        smokingAllowed: false,
      },
    });
  });

  it('sends a newly picked place', async () => {
    const sent: Sent = {};
    mockBackend(savedProfile(), sent);
    const user = userEvent.setup();
    renderApp('/profile/edit?tab=home', { token: fakeToken('deniz') });

    await user.click(await screen.findByRole('button', { name: 'Click the map' }));
    await waitFor(() => expect(screen.getByLabelText('City')).toHaveValue('Berlin'));
    await user.click(screen.getByRole('button', { name: 'Save home details' }));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved.'));
    expect(sent.home).toMatchObject({
      location: { country: 'Germany', city: 'Berlin', district: 'Kreuzberg', latitude: 52.5, longitude: 13.4 },
    });
  });

  it('leaves home details out for people who do not host', async () => {
    const sent: Sent = {};
    mockBackend(savedProfile(), sent);
    const user = userEvent.setup();
    renderApp('/profile/edit?tab=home', { token: fakeToken('deniz') });

    await user.click(await screen.findByRole('radio', { name: /Not right now/ }));
    expect(screen.queryByLabelText('How many guests can stay?')).not.toBeInTheDocument();
    expect(screen.getByText(/You are not hosting right now/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save home details' }));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved.'));
    expect(sent.home).toEqual({ hostingStatus: 'CANT_HOST', meetingStatus: 'CAN_MEET' });
  });
});

describe('Home details step', () => {
  it('saves the home and opens the dashboard', async () => {
    const sent: Sent = {};
    mockBackend(savedProfile({ homeDetails: null }), sent);
    const user = userEvent.setup();
    const { router } = renderApp('/profile/home', { token: fakeToken('deniz') });

    expect(await screen.findByRole('heading', { name: 'Tell travelers about your home' })).toBeInTheDocument();
    expect(screen.getByLabelText('How many guests can stay?')).toHaveValue(1);
    await user.click(screen.getByRole('radio', { name: /Private room/ }));
    await user.click(screen.getByRole('checkbox', { name: 'Wi-Fi' }));
    await user.click(screen.getByRole('checkbox', { name: 'Pets are welcome' }));
    await user.click(screen.getByRole('button', { name: 'Save and finish' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard'));
    expect(sent.home).toMatchObject({
      homeDetails: { maxGuests: 1, sleepingArrangement: 'PRIVATE_ROOM', hasWifi: true, petsAllowed: true, houseRules: '' },
    });
  });

  it('can be skipped', async () => {
    const sent: Sent = {};
    mockBackend(savedProfile({ homeDetails: null }), sent);
    const user = userEvent.setup();
    const { router } = renderApp('/profile/home', { token: fakeToken('deniz') });

    await user.click(await screen.findByRole('link', { name: 'Skip for now' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard'));
    expect(sent.home).toBeUndefined();
  });

  it('does not allow more than 20 guests', async () => {
    mockBackend(savedProfile({ homeDetails: null }));
    const user = userEvent.setup();
    renderApp('/profile/home', { token: fakeToken('deniz') });

    const guests = await screen.findByLabelText('How many guests can stay?');
    await user.clear(guests);
    await user.type(guests, '25');
    await user.click(screen.getByRole('button', { name: 'Save and finish' }));
    expect(await screen.findByText('Choose between 1 and 20 guests.')).toBeInTheDocument();
  });
});
