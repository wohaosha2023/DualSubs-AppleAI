function appleOneUseBulkFallback(mode, enabled, cues) {
  // A full-track VTT can contain thousands of cues. The legacy AI adapter
  // has a 5.5-second budget, so reserve it for reasonably sized fragments.
  return mode === "AI" && (enabled === true || enabled === "true") &&
    Array.isArray(cues) && cues.length >= 120;
}
