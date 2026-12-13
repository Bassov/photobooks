## Implementation

- [x] 1. Reader spring on the frames' clock (`reader.ts` `tick`); check 9 under CPU 4× — `e2e/kit-next-demo-wait-site.spec.ts`
- [x] 2. Site `lost` failures forced per mount and forgotten on unmount (`SiteMount`, `engine`, `arrive`) — `arrive.test.ts` "a demo's forced failure"
- [x] 3. `e2e/kit-next-r90-site-lost.spec.ts`: four pages equal fresh after the site scenario; a real failure stays

## Manual test scenarios

1. `/uikit/#/full/site-lightbox?scenario=A%20photo%20that%20did%20not%20load`, then (no reload) `#/full/spread-list-panel?scenario=Book`: no toast `Photos did not load`.
2. `/uikit/#/full/site-lightbox?scenario=A%20spread%20made%20in%20Design`: ArrowLeft / ArrowRight turn the page smoothly.
