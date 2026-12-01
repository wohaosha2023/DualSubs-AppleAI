# DualSubs-AppleAI

Apple One unified development is isolated in
`Loon/DualSubs.AppleOne.Candidate.plugin`. Build it with:

```sh
node src/config/build-candidate.mjs
node --test Tests/*.test.mjs
```

The fixed formal subscription remains `Loon/DualSubs.AppleAI.plugin` and is
not generated or overwritten by the candidate build.
