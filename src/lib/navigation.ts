/**
 * Full-page navigation. Auth changes the session cookie, so the destination
 * must be rendered by the server with that cookie rather than replayed from
 * the client router cache.
 */
export function navigateTo(path: string): void {
  window.location.assign(path);
}
