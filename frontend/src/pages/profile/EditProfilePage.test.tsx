import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { ProfileResponse } from '../../api/types';
import { fakeToken, formFields, jsonResponse, mockFetch, renderApp, testImage, testProfile } from '../../test/utils';

const ABOUT = 'Kadıköy local who loves ferries, simit and showing travelers around.';

const photo = (id: string) => ({ id, url: `/api/v1/photos/${id}` });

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
    photos: [photo('p1'), photo('p2'), photo('p3')],
    ...overrides,
  });
}

interface Sent {
  about?: unknown;
  home?: unknown;
  photos?: Record<string, string[]>;
  avatar?: Record<string, string[]>;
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
    if (path === '/api/v1/profiles/me/photos' && init.method === 'PUT') {
      const fields = (sent.photos = formFields(init.body));
      const added = (fields.files ?? []).map((_, index) => photo(`new${index + 1}`));
      return jsonResponse(200, [...(fields.keep ?? []).map(photo), ...added]);
    }
    if (path === '/api/v1/profiles/me/avatar' && init.method === 'PUT') {
      sent.avatar = formFields(init.body);
      return jsonResponse(200, photo('avatar2'));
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
      hostingStatus: 'CAN_HOST',
      meetingStatus: 'CAN_MEET',
    });
    // Photos that did not change are not sent again.
    expect(sent.photos).toBeUndefined();
    expect(sent.avatar).toBeUndefined();
  });

  it('shows the saved photos and saves the changed ones with the About tab', async () => {
    const sent: Sent = {};
    mockBackend(savedProfile({ avatarUrl: '/api/v1/photos/avatar1' }), sent);
    const user = userEvent.setup();
    renderApp('/profile/edit', { token: fakeToken('deniz') });

    const photos = await screen.findByRole('group', { name: 'Your photos' });
    expect(within(photos).getByRole('img', { name: 'Photo 1' })).toHaveAttribute('src', expect.stringContaining('/api/v1/photos/p1'));
    expect(within(photos).getByText('3/6')).toBeInTheDocument();
    // The profile picture shows in the top bar as well.
    expect(document.querySelector('.account-btn img')).toHaveAttribute('src', expect.stringContaining('/api/v1/photos/avatar1'));

    await user.click(within(photos).getByRole('button', { name: 'Remove photo 1' }));
    await user.upload(screen.getByTestId('gallery-input'), [testImage('beach.jpg'), testImage('cat.webp', 'image/webp')]);
    await user.upload(screen.getByLabelText('Change photo'), testImage('me.jpg'));
    await user.click(screen.getByRole('button', { name: 'Save about' }));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved.'));
    expect(sent.photos).toEqual({ keep: ['p2', 'p3'], files: ['beach.jpg', 'cat.webp'] });
    expect(sent.avatar).toEqual({ file: ['me.jpg'] });
    expect(within(photos).getByRole('img', { name: 'Photo 4' })).toHaveAttribute('src', expect.stringContaining('/api/v1/photos/new2'));
    expect(document.querySelector('.account-btn img')).toHaveAttribute('src', expect.stringContaining('/api/v1/photos/avatar2'));
  });

  it('asks for at least 3 photos before saving', async () => {
    const fetchMock = mockBackend(savedProfile({ photos: [photo('p1')] }));
    const user = userEvent.setup();
    renderApp('/profile/edit', { token: fakeToken('deniz') });

    const photos = await screen.findByRole('group', { name: 'Your photos' });
    expect(within(photos).getByText('Add at least 3 photos (you have 1). You can add up to 6.')).toBeInTheDocument();
    expect(within(photos).getAllByRole('button', { name: 'Add a photo' })).toHaveLength(5);
    await user.click(screen.getByRole('button', { name: 'Save about' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Please fix the highlighted fields.');
    expect(fetchMock).not.toHaveBeenCalledWith(expect.stringContaining('/profiles/edit/about'), expect.anything());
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

  it('has the hosting and meeting choices in the About tab, and hides home details for people who do not host', async () => {
    const sent: Sent = {};
    mockBackend(savedProfile(), sent);
    const user = userEvent.setup();
    renderApp('/profile/edit', { token: fakeToken('deniz') });

    const about = await screen.findByRole('tabpanel', { name: 'Edit about' });
    await user.click(within(about).getByRole('radio', { name: /Not right now/ }));
    await user.click(within(about).getByRole('radio', { name: /If our plans line up/ }));
    await user.click(screen.getByRole('button', { name: 'Save about' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved.'));
    expect(sent.about).toMatchObject({ hostingStatus: 'CANT_HOST', meetingStatus: 'MAY_MEET' });

    await user.click(screen.getByRole('tab', { name: 'Edit home details' }));
    const home = screen.getByRole('tabpanel', { name: 'Edit home details' });
    expect(within(home).queryByRole('radio', { name: /Not right now/ })).not.toBeInTheDocument();
    expect(within(home).queryByLabelText('How many guests can stay?')).not.toBeInTheDocument();
    expect(within(home).getByText(/You are not hosting right now/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save home details' }));

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved.'));
    expect(sent.home).toEqual({});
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
