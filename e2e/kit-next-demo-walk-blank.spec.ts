import { expect, test } from './fixtures/coverage'
import { sortOut, walk, type Place } from './fixtures/demoWalk'

// The walk of every `#/demo` control (`kit-next-demo-walk-every-control.spec.ts`) on an injected place: a control
// that blanks the demo (Contact sheet, React #185, Owner review 2026-12-10 Addendum 2) or logs an error changes
// the page too, and must still fail, named with its place, even when a list calls it quiet.

const PLACE = `
<div class="pk-demo-product"><div class="pk-demo-part" style="min-height: 200px">
  <output id="n">0</output>
  <button onclick="n.textContent = String(Number(n.textContent) + 1)">Count</button>
  <button onclick="document.querySelector('.pk-demo-product').replaceChildren()">Blank</button>
  <button onclick="document.querySelector('.pk-demo-part').replaceChildren()">Empty</button>
  <button onclick="console.error('boom'); n.textContent = 'x'">Log</button>
  <button onclick="setTimeout(() => { throw new Error('late') }, 0); n.textContent = 'y'">Throw</button>
  <button onclick="document.querySelector('.pk-demo-product').replaceChildren()">Quiet blank</button>
</div></div>`

const place: Place = {
  name: 'Injected',
  open: async (page) => {
    await page.setContent(PLACE)
  },
}

test('the walk fails a control that blanks the place or logs an error', async ({
  page,
}) => {
  const done = await walk(place, page)
  expect(done.map((p) => [p.name, p.outcome])).toEqual([
    ['Count', 'alive'],
    ['Blank', 'broken'],
    ['Empty', 'broken'],
    ['Log', 'broken'],
    ['Throw', 'broken'],
    ['Quiet blank', 'broken'],
  ])
  // a list that excuses `Quiet blank` as quiet does not excuse it broken
  const { unlisted } = sortOut(place.name, done, [
    { place: place.name, control: 'Quiet blank', why: 'listed as quiet' },
  ])
  expect(unlisted).toEqual([
    'Blank: broken (the place has no body)',
    'Empty: broken (the place body is empty)',
    'Log: broken (console.error: boom)',
    'Throw: broken (pageerror: late)',
    'Quiet blank: broken (the place has no body)',
  ])
})

test('a place that opens broken is named once', async ({ page }) => {
  const done = await walk(
    {
      name: 'Opens broken',
      open: async (p) => {
        await p.setContent(
          // two live buttons: each press opens the place again
          '<div class="pk-demo-product"><div class="pk-demo-part">' +
            '<button onclick="this.after(\'a\')">One</button><button onclick="this.after(\'b\')">Two</button>' +
            '</div></div>' +
            '<script>console.error("on open")</script>',
        )
      },
    },
    page,
  )
  expect(done[0]).toMatchObject({
    name: 'opening the place',
    outcome: 'broken',
    error: 'console.error: on open',
  })
  expect(done.filter((p) => p.outcome === 'broken')).toHaveLength(1)
})
