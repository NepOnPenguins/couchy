import { screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { placeFromPhoton } from '../../services/geocodingService';
import { fakeToken, formFields, jsonResponse, mockFetch, renderApp, testImage, testProfile } from '../../test/utils';
import { countWords, EMPTY_FORM, toCreateRequest, validateProfile } from './profileForm';

const ABOUT = 'Kadıköy local who loves ferries, simit and showing travelers around.';

const PHOTON_SEARCH = {
  features: [
    {
      geometry: { coordinates: [29.025, 40.991] },
      properties: { osm_type: 'N', osm_id: 1, type: 'locality', name: 'Kadıköy', state: 'Istanbul', district: 'Istanbul', country: 'Turkey' },
    },
    {
      geometry: { coordinates: [29.0, 41.0] },
      properties: { osm_type: 'W', osm_id: 2, type: 'house', name: 'Kadıköy Pier', city: 'Istanbul', country: 'Turkey' },
    },
  ],
};

const PHOTON_REVERSE = {
  features: [
    {
      geometry: { coordinates: [13.401, 52.501] },
      properties: { type: 'house', name: 'Some building', district: 'Kreuzberg', city: 'Berlin', country: 'Germany' },
    },
  ],
};

interface Captured {
  body?: unknown;
  photos?: Record<string, string[]>;
  avatar?: Record<string, string[]>;
}

/** The API (no profile until it is created) and the Photon geocoder. */
function mockBackend(captured: Captured = {}, photosStatus = 200) {
  let created = false;
  return mockFetch((path, init) => {
    if (path === '/api/v1/profiles/me/photos' && init.method === 'PUT') {
      captured.photos = formFields(init.body);
      return photosStatus === 200
        ? jsonResponse(200, [1, 2, 3].map((n) => ({ id: `p${n}`, url: `/api/v1/photos/p${n}` })))
        : jsonResponse(photosStatus);
    }
    if (path === '/api/v1/profiles/me/avatar' && init.method === 'PUT') {
      captured.avatar = formFields(init.body);
      return jsonResponse(200, { id: 'a1', url: '/api/v1/photos/a1' });
    }
    if (path.startsWith('/api/?')) return jsonResponse(200, PHOTON_SEARCH);
    if (path.startsWith('/reverse?')) return jsonResponse(200, PHOTON_REVERSE);
    if (path === '/api/v1/profiles/me') return created ? jsonResponse(200, testProfile()) : jsonResponse(404);
    if (path === '/api/v1/profiles/me/create' && init.method === 'POST') {
      captured.body = JSON.parse(String(init.body));
      created = true;
      return jsonResponse(201, testProfile());
    }
    return jsonResponse(200, []);
  });
}

async function fillEverything(user: UserEvent) {
  await user.type(screen.getByLabelText('First name'), 'Deniz');
  await user.type(screen.getByLabelText('Last name'), 'Aydın');
  await user.selectOptions(screen.getByLabelText('Gender'), 'Woman');
  await user.selectOptions(screen.getByLabelText('Pronouns'), 'Prefer not to say');
  await user.type(screen.getByLabelText('About you', { selector: 'textarea' }), ABOUT);
  await user.type(screen.getByLabelText('Languages you speak'), 'Turkish{Enter}English,');
  await user.click(screen.getByRole('radio', { name: /Yes, I can host/ }));
  await user.click(screen.getByRole('radio', { name: /Yes, let’s meet/ }));
  await user.type(screen.getByRole('combobox', { name: 'City or district' }), 'kadı');
  await user.click(await screen.findByRole('option', { name: /Kadıköy/ }));
  await addPhotos(user, 3);
}

/** Picks photos with the gallery's file picker (the "+" buttons open it). */
async function addPhotos(user: UserEvent, count: number) {
  const files = Array.from({ length: count }, (_, index) => testImage(`trip-${index + 1}.jpg`));
  await user.upload(screen.getByTestId('gallery-input'), files);
}

describe('Create profile', () => {
  it('updates the preview card as the form is filled in', async () => {
    mockBackend();
    const user = userEvent.setup();
    renderApp('/profile/create', { token: fakeToken('deniz') });

    const preview = await screen.findByRole('article', { name: 'How others will see you' });
    expect(within(preview).getByText('Your name')).toBeInTheDocument();
    expect(within(preview).getByText('@deniz')).toBeInTheDocument();

    await user.type(screen.getByLabelText('First name'), 'Deniz');
    await user.type(screen.getByLabelText('Last name'), 'Aydın');
    await user.type(screen.getByLabelText('Languages you speak'), 'Turkish{Enter}English{Enter}');

    expect(within(preview).getByRole('heading', { name: 'Deniz Aydın' })).toBeInTheDocument();
    expect(within(preview).getByText('Turkish')).toBeInTheDocument();
    expect(within(preview).getByText('English')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Pronouns'), 'Write my own…');
    expect(screen.getByLabelText('Your pronouns')).toHaveFocus();
    await user.keyboard('xe/xem');
    expect(within(preview).getByText('xe/xem')).toBeInTheDocument();
  });

  it('shows writing prompts in the empty about box and counts up to 500 words', async () => {
    mockBackend();
    const user = userEvent.setup();
    renderApp('/profile/create', { token: fakeToken('deniz') });

    const about = await screen.findByLabelText('About you', { selector: 'textarea' });
    const prompts = about.getAttribute('placeholder') ?? '';
    for (const prompt of ['A B O U T   Y O U', 'H O B B I E S', 'WHICH PLACES HAVE YOU BEEN TO?', 'WHAT DO YOU LIKE TO DO?', 'WHAT MUSIC DO YOU LIKE MOST?']) {
      expect(prompts).toContain(prompt);
    }
    expect(screen.getByText('0 / 500 words')).toBeInTheDocument();

    await user.click(about);
    await user.paste('word '.repeat(501));
    expect(screen.getByText('501 / 500 words')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Create my profile' }));
    expect(await screen.findByText('Keep it to 500 words or fewer.')).toBeInTheDocument();
  });

  it('takes pronouns and languages that are not in the lists', async () => {
    const captured: Captured = {};
    mockBackend(captured);
    const user = userEvent.setup();
    const { router } = renderApp('/profile/create', { token: fakeToken('deniz') });

    await screen.findByLabelText('First name');
    await fillEverything(user);
    await user.selectOptions(screen.getByLabelText('Pronouns'), 'Write my own…');

    // Chosen but left empty: asked for.
    await user.click(screen.getByRole('button', { name: 'Create my profile' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Please fix the highlighted fields.');
    expect(screen.getByLabelText('Your pronouns')).toHaveAccessibleDescription('This field is required.');

    await user.type(screen.getByLabelText('Your pronouns'), 'xe/xem');
    await user.type(screen.getByLabelText('Languages you speak'), 'Kurdish (Gorani)');
    await user.click(screen.getByRole('option', { name: /Add “Kurdish \(Gorani\)”/ }));
    // A suggestion can be picked with the arrow keys.
    await user.type(screen.getByLabelText('Languages you speak'), 'zaz{ArrowDown}{Enter}');

    await user.click(screen.getByRole('button', { name: 'Create my profile' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/profile/home'));
    expect(captured.body).toMatchObject({ pronouns: 'xe/xem', languages: 'Turkish, English, Kurdish (Gorani), Zaza' });
  });

  it('shows what is missing instead of sending an incomplete profile', async () => {
    const fetchMock = mockBackend();
    const user = userEvent.setup();
    renderApp('/profile/create', { token: fakeToken('deniz') });

    await user.type(await screen.findByLabelText('About you', { selector: 'textarea' }), 'Too short to count.');
    await user.click(screen.getByRole('button', { name: 'Create my profile' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Please fix the highlighted fields.');
    expect(screen.getByText('Write at least 10 words.')).toBeInTheDocument();
    expect(screen.getByText('Add at least one language.')).toBeInTheDocument();
    expect(screen.getByText('Search for your city or district and pick it from the list.')).toBeInTheDocument();
    expect(screen.getAllByText('Choose one.')).toHaveLength(4);
    expect(fetchMock).not.toHaveBeenCalledWith(expect.stringContaining('/profiles/me/create'), expect.anything());
  });

  it('creates the profile and asks a host about their home next', async () => {
    const captured: Captured = {};
    mockBackend(captured);
    const user = userEvent.setup();
    const { router } = renderApp('/profile/create', { token: fakeToken('deniz') });

    await screen.findByLabelText('First name');
    await fillEverything(user);
    // The names of the chosen place can be corrected.
    const city = screen.getByLabelText('City');
    expect(city).toHaveValue('Istanbul');
    await user.clear(city);
    await user.type(city, 'İstanbul');

    await user.click(screen.getByRole('button', { name: 'Create my profile' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/profile/home'));
    expect(await screen.findByRole('heading', { name: 'Tell travelers about your home' })).toBeInTheDocument();
    expect(captured.photos).toEqual({ files: ['trip-1.jpg', 'trip-2.jpg', 'trip-3.jpg'] });
    expect(captured.avatar).toBeUndefined();
    expect(captured.body).toEqual({
      firstName: 'Deniz',
      lastName: 'Aydın',
      about: ABOUT,
      gender: 'Woman',
      pronouns: null,
      languages: 'Turkish, English',
      hostingStatus: 'CAN_HOST',
      meetingStatus: 'CAN_MEET',
      location: { country: 'Turkey', city: 'İstanbul', district: 'Kadıköy', latitude: 40.991, longitude: 29.025 },
    });
  });

  it('goes straight to the dashboard when the user cannot host', async () => {
    const captured: Captured = {};
    mockBackend(captured);
    const user = userEvent.setup();
    const { router } = renderApp('/profile/create', { token: fakeToken('deniz') });

    await screen.findByLabelText('First name');
    await fillEverything(user);
    await user.click(screen.getByRole('radio', { name: /Not right now/ }));
    await user.click(screen.getByRole('button', { name: 'Create my profile' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard'));
    expect(captured.body).toMatchObject({ hostingStatus: 'CANT_HOST' });
  });

  it('needs 3 to 6 photos and uploads them with the profile picture after creating the profile', async () => {
    const captured: Captured = {};
    const fetchMock = mockBackend(captured);
    const user = userEvent.setup();
    const { router } = renderApp('/profile/create', { token: fakeToken('deniz') });

    await screen.findByLabelText('First name');
    await fillEverything(user);
    const photos = screen.getByRole('group', { name: 'Your photos' });
    expect(within(photos).getByText('3/6')).toBeInTheDocument();
    expect(within(photos).getAllByRole('button', { name: 'Add a photo' })).toHaveLength(3);

    // Removing one leaves too few.
    await user.click(within(photos).getByRole('button', { name: 'Remove photo 1' }));
    expect(within(photos).getByText('Add at least 3 photos (you have 2). You can add up to 6.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Create my profile' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Please fix the highlighted fields.');
    expect(fetchMock).not.toHaveBeenCalledWith(expect.stringContaining('/profiles/me/create'), expect.anything());

    // No more than 6.
    await addPhotos(user, 5);
    expect(within(photos).getByText('6/6')).toBeInTheDocument();
    expect(within(photos).getByText('You can add up to 6 photos.')).toBeInTheDocument();
    expect(within(photos).queryByRole('button', { name: 'Add a photo' })).not.toBeInTheDocument();

    await user.upload(screen.getByLabelText('Add a profile photo'), testImage('me.png', 'image/png'));
    await user.click(screen.getByRole('button', { name: 'Create my profile' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/profile/home'));
    expect(captured.avatar).toEqual({ file: ['me.png'] });
    expect(captured.photos).toEqual({ files: ['trip-2.jpg', 'trip-3.jpg', 'trip-1.jpg', 'trip-2.jpg', 'trip-3.jpg', 'trip-4.jpg'] });
  });

  it('refuses files that are not JPG, PNG or WebP', async () => {
    mockBackend();
    const user = userEvent.setup({ applyAccept: false });
    renderApp('/profile/create', { token: fakeToken('deniz') });

    await user.upload(await screen.findByTestId('gallery-input'), testImage('notes.txt', 'text/plain'));
    const photos = screen.getByRole('group', { name: 'Your photos' });
    expect(within(photos).getByText('Choose a JPG, PNG or WebP image.')).toBeInTheDocument();
    expect(within(photos).getByText('0/6')).toBeInTheDocument();
  });

  it('opens the edit page when the profile was created but the photos were not', async () => {
    mockBackend({}, 500);
    const user = userEvent.setup();
    const { router } = renderApp('/profile/create', { token: fakeToken('deniz') });

    await screen.findByLabelText('First name');
    await fillEverything(user);
    await user.click(screen.getByRole('button', { name: 'Create my profile' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/profile/edit'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Your profile was created, but the photos could not be uploaded.');
  });

  it('moves the area to where the map was clicked and fills in the names', async () => {
    mockBackend();
    const user = userEvent.setup();
    renderApp('/profile/create', { token: fakeToken('deniz') });

    await user.click(await screen.findByRole('button', { name: 'Click the map' }));

    await waitFor(() => expect(screen.getByLabelText('City')).toHaveValue('Berlin'));
    expect(screen.getByLabelText('District (optional)')).toHaveValue('Kreuzberg');
    expect(screen.getByTestId('location-map')).toHaveAttribute('data-point', '52.5,13.4');
  });

  it('goes to the dashboard when the user already has a profile', async () => {
    mockFetch((path) => (path === '/api/v1/profiles/me' ? jsonResponse(200, testProfile()) : jsonResponse(200, [])));
    const { router } = renderApp('/profile/create', { token: fakeToken('deniz') });

    await waitFor(() => expect(router.state.location.pathname).toBe('/dashboard'));
  });
});

describe('profile form helpers', () => {
  it('counts words like the backend', () => {
    expect(countWords('  one two\nthree   ')).toBe(3);
    expect(countWords(ABOUT)).toBe(10);
  });

  it('allows 10 to 500 words in the about text', () => {
    const about = (words: number) => validateProfile({ ...EMPTY_FORM, about: 'word '.repeat(words) }).about;
    expect(about(9)).toBe('createProfile.errors.aboutTooShort');
    expect(about(10)).toBeUndefined();
    expect(about(500)).toBeUndefined();
    expect(about(501)).toBe('createProfile.errors.aboutTooLong');
  });

  it('sends "prefer not to say" and an empty district as null', () => {
    const values = {
      ...EMPTY_FORM,
      firstName: ' Deniz ',
      lastName: 'Aydın',
      gender: 'prefer-not',
      pronouns: 'she/her',
      about: ABOUT,
      languages: ['Turkish'],
      hostingStatus: 'MAY_HOST' as const,
      meetingStatus: 'CANT_MEET' as const,
      place: { id: 'x', name: 'Berlin', detail: 'Germany', city: 'Berlin', district: null, country: 'Germany', latitude: 52.5, longitude: 13.4 },
      city: 'Berlin',
      district: '  ',
    };
    expect(validateProfile(values)).toEqual({});
    expect(toCreateRequest(values)).toMatchObject({ firstName: 'Deniz', gender: null, pronouns: 'she/her', location: { district: null } });
  });

  it('reads cities and districts from Photon results', () => {
    const at = (properties: Record<string, string>) => ({ geometry: { coordinates: [1, 2] as [number, number] }, properties });
    expect(placeFromPhoton(at({ type: 'city', name: 'New York', state: 'New York', country: 'United States' }))).toMatchObject({
      city: 'New York',
      district: null,
      detail: 'United States',
    });
    expect(placeFromPhoton(at({ type: 'district', name: 'Kreuzberg', city: 'Berlin', country: 'Germany' }))).toMatchObject({
      name: 'Kreuzberg',
      city: 'Berlin',
      district: 'Kreuzberg',
      detail: 'Berlin, Germany',
    });
    expect(placeFromPhoton(at({ type: 'state', name: 'Bavaria' }))).toBeNull();
  });
});
