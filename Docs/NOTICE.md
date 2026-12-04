# Upstream notices

- DualSubs Universal v1.8.3 (`ebe4098eb2a3651fdde0f3c18334a63653e5005c`), Apache-2.0.
- NSRingo TV v3.4.4 (`084eff98931d7b85392f47e779645ecc10bed7f2`), Apache-2.0.
- Vendored NSRingo bundles are modified at build time only to map the namespaced
  `iRingoThirdParty`, `iRingoWorkaroundSSLPinning`, and `iRingoLogLevel`
  arguments onto the upstream setting names. The old persistent settings remain
  fallback values; no store is cleared.

Pinned SHA-256 values for the unmodified v3.4.4 release assets:

- `request.bundle.js`: `5e4a3339d51f01e92059055de07a76bfd4f072ae57e3073059c1a04a3f490f9a`
- `response.bundle.js`: `35567e0bc825ee19a5a543edc85495cdf6cea9616c43e2d7e9dbf15c42a51302`
