// `site.html`'s second script: on `?perf=1` the written site loads the perf hooks (LoAF / frame pacing / event
// timing) beside the shelf, as the app does; without it nothing more is fetched.
if (new URLSearchParams(window.location.search).get('perf') === '1') {
  void import('./exposePerf').then(({ enablePerfHooks }) => {
    enablePerfHooks()
  })
}
