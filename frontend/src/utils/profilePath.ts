/** The address of a member's profile page: /profiles/nep */
export function profilePath(username: string | null): string {
  return `/profiles/${encodeURIComponent(username ?? '')}`;
}
