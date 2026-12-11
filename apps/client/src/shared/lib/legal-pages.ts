const legalPages = new Set(['/imprint', '/privacy', '/terms']);

/** These public documents do not need a Clerk identity or session. */
export function isLegalPage(pathname: string) {
  return legalPages.has(pathname.replace(/\/$/, ''));
}
