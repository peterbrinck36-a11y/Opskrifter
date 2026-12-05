const CHALLENGE_MARKERS = [
  /<title>\s*just a moment\.\.\./i,
  /<title>\s*attention required/i,
  /cf-browser-verification/i,
  /cf-challenge/i,
  /challenge-platform/i,
  /checking your browser before accessing/i,
  /verifying you are human/i,
  /enable javascript and cookies to continue/i,
  /ddos-guard/i,
];

/**
 * Bot-protection pages come in two shapes: a plain 403/429 block and a small
 * "Just a moment..." interstitial that a real browser can solve. Both are
 * worth retrying in a browser or against an archive snapshot.
 */
export function looksLikeBotChallenge(status: number, body: string): boolean {
  if (status === 403 || status === 429) return true;

  const sample = body.slice(0, 200_000);
  const marked = CHALLENGE_MARKERS.some((marker) => marker.test(sample));
  if (!marked) return false;
  if (status === 200) return sample.length < 400_000;
  if (status === 503) return true;
  return false;
}

export function looksLikeChallengeTitle(title: string): boolean {
  return /just a moment|attention required|checking your browser|verifying you are human|security check|ddos-guard/i.test(
    title,
  );
}
