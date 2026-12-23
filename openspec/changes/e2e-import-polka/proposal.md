## Proposal

Task: e2e-import-polka — Photo import specs on Polka (scope / Done when: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- Deleting the old specs (task `polka-only`); `design-r40-relink` (old look only).
- Thumbs after `Change photo folder…` and the broken JPEG kept by the making: PR body `Gaps`.

### Delta / Risk

- Three small gap fixes in Polka (no spec delta: the behaviour is already specified for the photo folder): the tray's `Allow access to <folder>` (kit `TrayNotice`), the folder check as the tray row `Checking photos`, the status line `Photos added; the folder will need to be added again after reload`.
- Security: the re-grant calls today's `regrantPhotoFolder` (`requestPermission` read on the stored handle), no new permission path.
