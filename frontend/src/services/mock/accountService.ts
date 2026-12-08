/*
 * [mock] The backend stores when a user signed up but does not return it yet.
 * Until it does, the first time this browser sees a user counts as "member since".
 * Swap the body of getMemberSince for an API call; the signature stays the same.
 */

const key = (username: string) => `couchy.memberSince.${username}`;

export const accountService = {
  async getMemberSince(username: string): Promise<Date> {
    try {
      const stored = localStorage.getItem(key(username));
      if (stored && !Number.isNaN(Date.parse(stored))) return new Date(stored);
      const now = new Date();
      localStorage.setItem(key(username), now.toISOString());
      return now;
    } catch {
      // Storage blocked (private mode): fall back to today.
      return new Date();
    }
  },
};
