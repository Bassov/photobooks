# polka-finish-site

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-finish-site
Status: done

P41 of Spec rd-prod-w6 §7 (lane finish-ui, after P40 `polka-finish-pdf`): the Publish and Website cards on the
Finish sheet, drawn by the kit's `PublishCardView` / `SiteCardView` (`in-app-publish` IP01–IP08, `static-export`
SE01–SE07) over today's publish and site-export runs.

## Scope

- [ ] `src/polka/finish/publishModel.ts` (+ test, pure): hosting summary + publish run + published record →
      `PublishCardView` props (IP01 incl. a run ending `unconnected`; `goesTo` / `online`; steps; IP05 done;
      IP06 `answered` + `wentUp`; IP07 the four key reasons with the bucket; IP08 `waits`).
- [ ] `src/polka/finish/PublishCard.tsx` (+ test): `startPublish()` / `startPublish(true)`, `Copy link`,
      `Open site` → `homeUrl` in a new tab; `Open Hosting settings` / `Connect hosting`.
- [ ] `src/polka/finish/siteModel.ts` (+ test, pure): folder + export run + other published titles →
      `SiteCardView` props (SE01–SE07).
- [ ] `src/polka/finish/useSiteFolder.ts` (+ test): `loadExportFolder` / `pickExportFolder`,
      `requestFolderWrite` inside the press, then `startExportSite(folder)`.
- [ ] `src/polka/finish/SiteCard.tsx` (+ test); `FinishHost.tsx` mounts both cards.
- [ ] Door lines for `PublishCardView` / `SiteCardView` in `src/polka/kitFinish.ts` and `FINISH_MODULES` if
      needed.
- [ ] e2e `e2e/polka-finish-site.spec.ts`: Musts N1–N12 (N13 not applicable: D8, no interface size).
- **Browser check:** `?ui=polka&testLibrary`, open Finish: Publish and the website card at rest, running, done and
  failed as the kit's IP01–IP08 / SE01–SE07.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree` green; N1–N12 pass in
`e2e/polka-finish-site.spec.ts`; unit tests for `publishModel.ts`, `siteModel.ts`, `useSiteFolder.ts`.
