# rd-settings-shop-edit-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-settings-shop-edit-flake
Status: done

## Scope

- [x] The new kit opens a page or scenario in its state at once: no transition runs while it mounts, so PS03
      (`e2e/kit-next-settings-shop-edit.spec.ts:84`) no longer reads the wrong ring mid-transition on CI. Fixed in the
      kit frame for every `uikit/next/src/ui/**` control (`kit/still.ts`, `kit/page.css`), PS03 unchanged.
- [x] A state change after mount still transitions.
- **Browser check:** `e2e/kit-next-state-mount.spec.ts`: PS03's first frame shows both wrong rings final with no
  running animation; focusing a field after mount has a running transition. 20/20 with `--repeat-each=20`, PS03 too.
