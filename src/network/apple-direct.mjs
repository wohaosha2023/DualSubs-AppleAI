export const appleTvDirectDomains = Object.freeze([
  "uts-api.itunes.apple.com",
  "umc-tempo-api.apple.com",
  "play.itunes.apple.com",
  "play-cdn.itunes.apple.com",
  "play-edge.itunes.apple.com",
  "play-edge-cdn.itunes.apple.com",
  "hls.itunes.apple.com",
  "hls-svod.itunes.apple.com"
]);

// Exact service hosts captured from the device on 2026-12-01. Keep this list
// narrow: no apple.com, itunes.apple.com, icloud.com, or gc.apple.com suffixes.
export const observedServiceDirectDomains = Object.freeze([
  "amp-api.fitness.apple.com",
  "profile.gc.apple.com",
  "stats.gc.apple.com"
]);

export function buildAppleTvRules() {
  return [
    ...appleTvDirectDomains.map(domain => `DOMAIN,${domain},DIRECT`),
    ...observedServiceDirectDomains.map(domain => `DOMAIN,${domain},DIRECT`),
    // Service-specific suffix observed for Apple TV/Fitness media. This does
    // not capture apple.com, itunes.apple.com or iCloud globally.
    "DOMAIN-SUFFIX,tv.apple.com,DIRECT"
  ];
}

