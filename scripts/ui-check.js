// UI check: drives the app in demo mode with Playwright on a phone-sized screen, clicks
// every button, opens every dropdown, scrolls every list, screenshots each state, and
// measures layout problems in code:
//   - icons off-center in their buttons
//   - siblings in a centered flex row whose vertical centers don't line up
//   - text overflowing its box, and anything sticking out past the screen edge
//   - layout jumping on hover, on scroll, and when a sheet opens
// Usage: start the dev server in demo mode (npm run dev with no .env.local), then
//   node scripts/ui-check.js [baseUrl] [--dark]
import { chromium } from 'playwright'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'

const BASE = process.argv.find((a) => a.startsWith('http')) ?? 'http://localhost:5180/'
const DARK = process.argv.includes('--dark')
const LOGIN_URL = 'http://localhost:5181/#/login'
const OUT = new URL(`../ui-check/${DARK ? 'dark' : 'light'}/`, import.meta.url).pathname
rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })

const issues = []
const clicked = new Set()
const seen = new Map() // descriptor → state it was first seen in
let shot = 0
let stateName = ''

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  colorScheme: DARK ? 'dark' : 'light',
})
const page = await context.newPage()
const consoleErrors = []
page.on('console', (m) => m.type() === 'error' && consoleErrors.push(m.text()))
page.on('pageerror', (e) => consoleErrors.push(e.message))
// Fixed mid-afternoon on Dec 18, 2026 (day after surgery) so due/overdue states show.
await page.clock.setFixedTime(new Date(2026, 11, 18, 14, 30))

// ---------- measurement helpers (run in the page) ----------

async function describeButtons() {
  return page.evaluate(() =>
    [...document.querySelectorAll('button, a.tab, select')]
      .filter((el) => el.offsetParent !== null || getComputedStyle(el).position === 'fixed')
      .map((el) => el.dataset.test || el.getAttribute('aria-label') || el.textContent.trim().replace(/\s+/g, ' ').slice(0, 40) || el.tagName),
  )
}

async function audit(label) {
  const found = await page.evaluate(() => {
    const out = []
    const vis = (el) => {
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && !el.closest('.sr-only')
    }
    const name = (el) => {
      const t = el.dataset?.test || el.getAttribute?.('aria-label') || el.className?.baseVal || el.className || el.tagName
      const text = (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30)
      return `${el.tagName.toLowerCase()}[${t}]${text ? ` "${text}"` : ''}`
    }
    const W = document.documentElement.clientWidth

    // 1. Icons centered in their buttons.
    for (const btn of document.querySelectorAll('button, a.tab, .ring')) {
      if (!vis(btn)) continue
      const svg = btn.querySelector(':scope > svg, :scope > span > svg, :scope > .ring > svg')
      if (!svg || !vis(svg)) continue
      const b = btn.getBoundingClientRect()
      const s = svg.getBoundingClientRect()
      const cs = getComputedStyle(btn)
      const padT = parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth)
      const padB = parseFloat(cs.paddingBottom) + parseFloat(cs.borderBottomWidth)
      const innerCy = b.top + padT + (b.height - padT - padB) / 2
      const dy = s.top + s.height / 2 - innerCy
      const iconOnly = !btn.textContent.trim()
      const dx = s.left + s.width / 2 - (b.left + b.width / 2)
      if (iconOnly && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) out.push(`icon off-center in ${name(btn)}: dx=${dx.toFixed(1)} dy=${dy.toFixed(1)}`)
      else if (!iconOnly && btn.matches('.btn, .tab') && getComputedStyle(btn).flexDirection === 'row' && Math.abs(dy) > 1)
        out.push(`icon not vertically centered in ${name(btn)}: dy=${dy.toFixed(1)}`)
    }

    // 2. Centered flex rows: children's vertical centers should match.
    for (const el of document.querySelectorAll('body *')) {
      if (!vis(el)) continue
      const cs = getComputedStyle(el)
      if (!cs.display.includes('flex') || cs.flexDirection !== 'row' || cs.alignItems !== 'center' || cs.flexWrap === 'wrap') continue
      const kids = [...el.children].filter((k) => vis(k) && getComputedStyle(k).position !== 'absolute')
      if (kids.length < 2) continue
      const centers = kids.map((k) => {
        const r = k.getBoundingClientRect()
        return r.top + r.height / 2
      })
      const spread = Math.max(...centers) - Math.min(...centers)
      if (spread > 1.01) out.push(`misaligned children in ${name(el)}: centers differ by ${spread.toFixed(1)}px`)
    }

    // 3. Inputs side by side in a grid should share top and height.
    for (const grid of document.querySelectorAll('.row-2, .slot-grid, .max-row')) {
      if (!vis(grid)) continue
      const inputs = [...grid.querySelectorAll(':scope .input')].filter(vis)
      const rows = new Map()
      for (const i of inputs) {
        const r = i.getBoundingClientRect()
        const key = [...rows.keys()].find((t) => Math.abs(t - r.top) < 12) ?? r.top
        if (!rows.has(key)) rows.set(key, [])
        rows.get(key).push(r)
      }
      for (const rs of rows.values()) {
        if (rs.length < 2) continue
        const tops = rs.map((r) => r.top), hs = rs.map((r) => r.height)
        if (Math.max(...tops) - Math.min(...tops) > 0.5 || Math.max(...hs) - Math.min(...hs) > 0.5)
          out.push(`inputs in ${name(grid)} not lined up: tops ${tops.map((t) => t.toFixed(1))}, heights ${hs.map((h) => h.toFixed(1))}`)
      }
    }

    // 4. Text overflow: clipped text, and anything past the screen edges.
    if (document.documentElement.scrollWidth > W + 1) out.push(`page scrolls sideways: ${document.documentElement.scrollWidth} > ${W}`)
    for (const el of document.querySelectorAll('body *')) {
      if (!vis(el) || el.closest('svg')) continue
      const r = el.getBoundingClientRect()
      const fixedish = el.closest('.backdrop, .tabbar, .toast')
      if ((r.right > W + 0.5 || r.left < -0.5) && !fixedish?.matches('.toast')) out.push(`sticks out of screen: ${name(el)} (${r.left.toFixed(1)}–${r.right.toFixed(1)})`)
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
      if (hasText && !['INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName)) {
        if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow !== 'ellipsis' && el.clientWidth > 0)
          out.push(`text overflows: ${name(el)} (${el.scrollWidth} > ${el.clientWidth})`)
        // Text that spills outside its parent box.
        const p = el.parentElement.getBoundingClientRect()
        if (r.right > p.right + 1 && getComputedStyle(el.parentElement).overflow === 'visible' && !el.parentElement.matches('.name, .meta, .stats, .prn-meta'))
          out.push(`text spills out of parent: ${name(el)} right ${r.right.toFixed(1)} > ${p.right.toFixed(1)}`)
      }
    }
    // Select text cut off: the chosen option wider than the box.
    for (const s of document.querySelectorAll('select')) {
      if (!vis(s)) continue
      const c = document.createElement('canvas').getContext('2d')
      const cs = getComputedStyle(s)
      c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
      const textW = c.measureText(s.options[s.selectedIndex]?.text ?? '').width
      const room = s.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
      if (textW > room + 1) out.push(`select text cut off: ${name(s)} "${s.options[s.selectedIndex]?.text}" (${textW.toFixed(0)} > ${room.toFixed(0)})`)
    }

    // 5. A "·" separator left alone at the start or end of a wrapped line.
    for (const el of document.querySelectorAll('main *, .sheet *')) {
      if (!vis(el)) continue
      for (const n of el.childNodes) {
        if (n.nodeType !== 3 || !n.textContent.includes('·')) continue
        const text = n.textContent
        for (let i = text.indexOf('·'); i >= 0; i = text.indexOf('·', i + 1)) {
          const r = document.createRange()
          r.setStart(n, i)
          r.setEnd(n, i + 1)
          const dot = r.getBoundingClientRect()
          const before = document.createRange()
          before.setStart(n, Math.max(0, i - 2))
          before.setEnd(n, Math.max(0, i - 1))
          const after = document.createRange()
          after.setStart(n, Math.min(text.length - 1, i + 2))
          after.setEnd(n, Math.min(text.length, i + 3))
          const b = before.getBoundingClientRect(), a = after.getBoundingClientRect()
          if (i > 1 && Math.abs(b.top - dot.top) > 2) out.push(`separator starts a line in ${name(el)}`)
          if (i + 3 <= text.length && Math.abs(a.top - dot.top) > 2) out.push(`separator ends a line in ${name(el)}`)
        }
      }
    }

    // 6. Cramped buttons: content (icon + text) leaves less than 6px free on a side.
    for (const btn of document.querySelectorAll('.btn, .taken, .tag')) {
      if (!vis(btn)) continue
      const b = btn.getBoundingClientRect()
      const r = document.createRange()
      r.selectNodeContents(btn)
      const c = r.getBoundingClientRect()
      const left = c.left - b.left, right = b.right - c.right
      if (c.width && Math.min(left, right) < 6) out.push(`cramped: ${name(btn)} has ${Math.min(left, right).toFixed(1)}px beside its content`)
    }

    // 7. Content hidden under the tab bar when scrolled to the bottom is checked separately.
    return out
  })
  for (const f of found) issues.push(`[${label}] ${f}`)
  for (const d of await describeButtons()) if (!seen.has(d)) seen.set(d, label)
}

async function snap(label) {
  stateName = label
  await page.waitForTimeout(150)
  const file = `${String(++shot).padStart(2, '0')}-${label.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`
  await page.screenshot({ path: OUT + file, fullPage: false })
  await audit(label)
}

// Positions of every visible element, for detecting layout shifts.
const layout = () =>
  page.evaluate(() =>
    [...document.querySelectorAll('main *, nav *, .sheet *')]
      .filter((el) => el.getBoundingClientRect().width > 0)
      .map((el) => {
        const r = el.getBoundingClientRect()
        // Fixed things (tab bar, sheets) don't move with the page; everything else is
        // measured against the document so scrolling-into-view isn't counted as a shift.
        const fixed = el.closest('.tabbar, .backdrop, .toast')
        return [r.left, r.top + (fixed ? 0 : window.scrollY), r.width, r.height].map((n) => Math.round(n * 2) / 2).join(',')
      }),
  )

async function hoverAll(label) {
  // Hover every button and make sure nothing moves or resizes.
  const inSheet = await page.locator('.sheet').count()
  const handles = await page.$$(inSheet ? '.sheet button:visible' : 'main button:visible, nav a:visible')
  const before = await layout()
  for (const h of handles) {
    await h.hover({ force: true }).catch(() => {})
    const after = await layout()
    if (after.length !== before.length || after.some((v, i) => v !== before[i])) {
      const d = await h.evaluate((el) => el.dataset.test || el.textContent.trim().slice(0, 30))
      issues.push(`[${label}] layout moved while hovering "${d}"`)
    }
  }
  await page.mouse.move(0, 0)
}

async function scrollCheck(label, scroller = null) {
  // Scroll top → bottom in steps; fixed bar must not move, widths must not change,
  // and the last item must end above the tab bar (not hidden behind it).
  const res = await page.evaluate(async (sel) => {
    const el = sel ? document.querySelector(sel) : document.scrollingElement
    const tab = document.querySelector('.tabbar')
    const main = document.querySelector('main')
    const t0 = tab?.getBoundingClientRect().top
    const w0 = main?.getBoundingClientRect().width
    const out = []
    const steps = 6
    for (let i = 1; i <= steps; i++) {
      el.scrollTop = ((el.scrollHeight - el.clientHeight) * i) / steps
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      if (tab && Math.abs(tab.getBoundingClientRect().top - t0) > 0.5) out.push(`tab bar moved on scroll (${t0} → ${tab.getBoundingClientRect().top})`)
      if (main && Math.abs(main.getBoundingClientRect().width - w0) > 0.5) out.push(`page width changed on scroll`)
    }
    if (!sel && tab) {
      const items = [...main.querySelectorAll('li, .btn, p, section')].filter((e) => e.getBoundingClientRect().height > 0)
      const last = items.reduce((a, b) => (b.getBoundingClientRect().bottom > a.getBoundingClientRect().bottom ? b : a), items[0])
      if (last && last.getBoundingClientRect().bottom > tab.getBoundingClientRect().top + 0.5)
        out.push(`last item hidden under the tab bar (${last.getBoundingClientRect().bottom.toFixed(0)} > ${tab.getBoundingClientRect().top.toFixed(0)})`)
    }
    return { out, scrollable: el.scrollHeight > el.clientHeight }
  }, scroller)
  for (const o of res.out) issues.push(`[${label}] ${o}`)
  await snap(`${label} scrolled to bottom`)
  await page.evaluate((sel) => ((sel ? document.querySelector(sel) : document.scrollingElement).scrollTop = 0), scroller)
  return res.scrollable
}

// Open a sheet and check the page behind it didn't shift.
async function openSheet(clickFn, label) {
  const before = await page.evaluate(() => document.querySelector('main').getBoundingClientRect().left)
  await clickFn()
  await page.waitForSelector('.sheet')
  const after = await page.evaluate(() => document.querySelector('main').getBoundingClientRect().left)
  if (Math.abs(after - before) > 0.5) issues.push(`[${label}] page shifted ${(after - before).toFixed(1)}px when the sheet opened`)
  await snap(label)
}

const click = async (sel, opts = {}) => {
  const loc = typeof sel === 'string' ? page.locator(sel).first() : sel
  const d = await loc.evaluate((el) => el.dataset.test || el.getAttribute('aria-label') || el.textContent.trim().replace(/\s+/g, ' ').slice(0, 40) || el.tagName)
  clicked.add(d)
  await loc.click(opts)
  await page.waitForTimeout(120)
}
const t = (name) => `[data-test="${name}"]`
// Every option of a dropdown, one at a time (native selects can't be drawn open headless).
async function everyOption(sel, label, restore = true) {
  const loc = page.locator(sel).first()
  const original = await loc.inputValue()
  const opts = await loc.evaluate((s) => [...s.options].map((o) => o.value))
  clicked.add(await loc.evaluate((el) => el.dataset.test || el.getAttribute('aria-label') || el.tagName))
  for (const v of opts) {
    await loc.selectOption(v)
    await snap(`${label} = ${v || 'all'}`)
  }
  if (restore) await loc.selectOption(original)
}
const closeSheet = () => click('.sheet .close')

// ---------- the walk-through ----------

await page.goto(BASE)
await page.waitForSelector('main')
await snap('today')
await hoverAll('today')
await scrollCheck('today')

// Low supply: none in sample data, so make one by fixing Tylenol's count to 10 (2 days).
// Then a no-refills one: aspirin to 3.

// Check a due dose (Acetaminophen midday, 2:30pm): there's a min-gap 8h since 7:05? No, 7.4h → warning sheet.
const midday = page.locator('[data-slot="midday"] [data-test="dose-row"]').first()
await click(midday.locator('button.check'))
await page.waitForSelector('.sheet')
await snap('today gap warning sheet')
await everyOption(`.sheet ${t('dose-source')}`, 'dose sheet source')
await page.locator(t('dose-pills')).fill('8')
await snap('today daily max warning (8 pills)')
await page.locator(t('dose-pills')).fill('2')
await hoverAll('dose sheet')
await click(t('save-dose'))
await snap('today midday logged')

// Uncheck → toast with Undo, then Undo.
await click(midday.locator('button.check'))
await snap('today unchecked toast')
await click('.toast .act')
await snap('today undo')

// Edit the logged time chip.
await openSheet(() => click(midday.locator(t('edit-taken'))), 'edit logged dose sheet')
await closeSheet()

// Check a dose with no warning (aspirin evening, 7pm: due window later; still allowed).
const evening = page.locator('[data-slot="evening"] [data-test="dose-row"]').first()
await click(evening.locator('button.check'))
await snap('today evening logged toast')
await click('.toast .act') // Change time
await page.waitForSelector('.sheet')
await snap('change time sheet from toast')
await page.locator(t('dose-time')).fill('2026-12-18T14:00')
await click(t('save-dose'))

// Double-tap guard: two quick taps on Took one must log one dose.
await page.evaluate(async () => {
  const b = document.querySelectorAll('[data-test="took-one"]')[0]
  b.click(); b.click()
  await new Promise((r) => setTimeout(r, 300))
})
const doubles = await page.locator('[data-test="prn-row"]').first().locator('[data-test="prn-log"]').count()
if (doubles !== 1) issues.push(`[double-tap] expected 1 new dose, got ${doubles}`)
await snap('after double-tap took one')
await page.locator('[data-test="prn-row"]').first().locator('[data-test="prn-log"]').first().click()
await page.locator('[data-test="delete-dose"]').click()

// As-needed: Took one (oxycodone at 8:15 → 4h gap passed; zofran fine).
const prn = page.locator(t('prn-row'))
await click(prn.nth(0).locator(t('took-one')))
await snap('took one zofran')
await click(prn.nth(1).locator(t('took-one'))) // oxycodone, OK since 8:15
await click(prn.nth(1).locator(t('took-one'))) // again → gap warning sheet
await page.waitForSelector('.sheet')
await snap('took one again gap warning')
await closeSheet()
await openSheet(() => click(prn.nth(1).locator(t('prn-log')).first()), 'edit as-needed dose')
await hoverAll('edit as-needed dose')
await click(t('delete-dose'))
await snap('deleted as-needed dose')

// Every remaining checkbox on Today: uncheck, then check again (closing any sheet).
for (const box of await page.locator('[data-test="dose-row"] button.check').all()) {
  for (let i = 0; i < 2; i++) {
    await click(box)
    if (await page.locator('.sheet').count()) await closeSheet()
  }
}
await snap('today after toggling every box')

// Day navigation: previous day (backfill), check a box → sheet with slot time.
await click(t('prev-day'))
await snap('yesterday')
await scrollCheck('yesterday')
const row = page.locator('[data-slot="midday"] [data-test="dose-row"]').first()
await click(row.locator('button.check')) // uncheck yesterday's midday
await snap('yesterday unchecked')
await openSheet(() => click(row.locator('button.check')), 'backfill sheet yesterday')
await click(t('save-dose'))
await snap('backfilled')
await click(t('prev-day'))
await snap('before surgery (nothing scheduled)')
await click(t('next-day'))
await click(t('next-day'))
await click(t('next-day'))
await snap('tomorrow')
await click(t('go-today'))
await snap('back to today')

// ---------- Meds ----------
await click(t('tab-meds'))
await snap('meds')
await hoverAll('meds')
await scrollCheck('meds')

const card = (i) => page.locator(t('med-card')).nth(i)
// Fix count: Tylenol → 10 (low, with refills banner).
await openSheet(() => click(card(0).locator(t('fix-count-btn'))), 'fix count sheet')
await click('.sheet-actions .btn:not(.primary)') // Cancel
await click(card(0).locator(t('fix-count-btn')))
await page.locator(t('fix-count')).fill('10')
await click(t('fix-save'))
// Aspirin → 3 (low, no refills).
await click(card(1).locator(t('fix-count-btn')))
await page.locator(t('fix-count')).fill('3')
await click(t('fix-save'))
await snap('meds after fixes')

// Refill with refills left: same quantity question → Different amount → Save.
await openSheet(() => click(card(0).locator(t('refill'))), 'refill sheet (has refills)')
await click(t('refill-other'))
await snap('refill different amount')
await closeSheet()
await click(card(0).locator(t('refill')))
await click(t('refill-yes'))
await snap('tylenol refilled (no refills left now)')
// No refills: warning → cancel, then → yes → form → save.
await openSheet(() => click(card(0).locator(t('refill'))), 'refill sheet (no refills warning)')
await click(t('refill-cancel'))
await click(card(0).locator(t('refill')))
await click(t('refill-confirm-new'))
await snap('refill new prescription form')
await page.locator(t('refill-new-refills')).fill('2')
await click(t('refill-save'))
await snap('meds after new prescription')

// Today should now show the aspirin banner.
await click(t('tab-today'))
await snap('today with low-supply banner')
await click(t('low-banner'))
await snap('banner went to meds')

// Edit a med: every control in the form.
await click(card(0).locator(t('edit-med')))
await snap('edit med form')
await hoverAll('edit med form')
await scrollCheck('edit med form')
await everyOption(t('f-max-unit'), 'max unit')
for (const k of ['f-slot-midday', 'f-slot-midday', 'f-kind-prn', 'f-kind-scheduled', 'f-course-days', 'f-course-end', 'f-course-ongoing', 'f-slot-evening', 'f-slot-evening']) await click(t(k))
await click(t('f-course-days'))
await snap('edit med course days')
await click(t('f-course-end'))
await snap('edit med course end')
await click(t('f-course-ongoing'))
await click(t('f-cancel'))

// New med: validation errors, mg max needing mg per pill, then save.
await click(t('add-med'))
await click(t('f-save'))
await snap('new med validation errors')
await page.locator(t('f-name')).fill('Ibuprofen with a deliberately very long name to test wrapping')
await page.locator(t('f-common')).fill('Advil')
await page.locator(t('f-purpose')).fill('Swelling and pain, a fairly long purpose line to test wrapping on a phone')
await page.locator(t('f-strength')).fill('200 mg / 10 mg')
await page.locator(t('f-max')).fill('1200')
await page.locator(t('f-max-unit')).selectOption('mg')
await snap('new med mg per pill needed')
await page.locator(t('f-mg')).fill('200')
await click(t('f-slot-morning'))
await click(t('f-slot-bedtime'))
await click(t('f-course-days'))
await page.locator(t('f-start')).fill('2026-12-18')
await page.locator(t('f-days')).fill('5')
await page.locator(t('f-count')).fill('30')
await page.locator(t('f-notes')).fill('Take with food')
await snap('new med filled')
await click(t('f-save'))
await snap('meds with new med')
await scrollCheck('meds with new med')

// Archive it, show archived, restore.
const last = page.locator(t('med-card')).last()
await click(last.locator(t('edit-med')))
await click(t('f-archive'))
await snap('archived toast')
await scrollCheck('meds with archived')
await click(t('toggle-archived'))
await snap('archived list open')
await click(t('restore'))
await click(page.locator(t('med-card')).last().locator(t('edit-med')))
await click(t('f-archive'))
await click(t('toggle-archived'))
await click(t('toggle-archived'))
// Back button in form
await click(page.locator(t('med-card')).first().locator(t('edit-med')))
await click(t('form-back'))

// Per-med history link.
await click(card(0).locator(t('med-history')))
await snap('history filtered to tylenol')

// ---------- History ----------
await click(t('tab-history'))
await snap('history')
await hoverAll('history')
await scrollCheck('history')
await everyOption(t('history-filter'), 'history filter', true)
const entries = page.locator(t('history-entry'))
// A dose, a refill, a correction.
await openSheet(() => click(page.locator(`${t('history-entry')}[data-type="dose"]`).first()), 'history edit dose')
await page.locator(t('dose-time')).fill('2026-12-18T06:00')
await snap('history edit dose moved earlier')
await click(t('save-dose'))
await openSheet(() => click(page.locator(`${t('history-entry')}[data-type="refill"]`).first()), 'history edit refill')
await click(t('adj-save'))
await click(page.locator(`${t('history-entry')}[data-type="refill"]`).first())
await click(t('adj-delete'))
await snap('refill deleted')
await openSheet(() => click(page.locator(`${t('history-entry')}[data-type="correction"]`).first()), 'history edit correction')
await click(t('adj-delete'))
// Past dose flow.
await openSheet(() => click(t('log-past')), 'past dose picker')
await everyOption(t('pick-med'), 'pick med', false)
await page.locator(t('pick-med')).selectOption({ index: 0 })
await click(t('pick-next'))
await snap('past dose sheet')
await click(t('save-dose'))
await snap('history after past dose')
if (await page.locator(t('show-older')).count()) await click(t('show-older'))

// ---------- Settings ----------
await click(t('tab-settings'))
await snap('settings')
await hoverAll('settings')
await scrollCheck('settings')
await page.locator(t('s-bedtime')).fill('22:30')
await page.locator(t('s-low')).fill('5')
await snap('settings dirty')
await click(t('s-save'))
await snap('settings saved')
await click(t('s-reset'))
await click(t('s-save'))
await click(t('tab-today'))
await snap('today after settings')

// Leave demo → login screen (sign-out reloads).
await click(t('tab-settings'))
await click(t('sign-out'))
await page.waitForSelector('main')
await snap('after reset sample data')
// The login screen only shows when Supabase is configured: a second server with a dummy URL.
await page.goto(LOGIN_URL)
await page.waitForSelector(t('login-demo'))
await snap('login')
await hoverAll('login')
await page.locator(t('login-email')).fill('someone@example.com')
await page.locator(t('login-password')).fill('x')
await click(t('login-submit'))
await page.waitForSelector('.err')
await snap('login error')
await click(t('login-demo'))
await snap('demo again')

// Wide screen: sheet as a centered dialog.
await page.setViewportSize({ width: 1024, height: 800 })
await click(t('tab-meds'))
await openSheet(() => click(t('refill')), 'wide refill dialog')
await closeSheet()
await snap('wide meds')
// Small phone.
await page.setViewportSize({ width: 320, height: 640 })
await click(t('tab-today'))
await snap('small phone today')
await click(t('tab-meds'))
await snap('small phone meds')
await click(page.locator(t('med-card')).first().locator(t('edit-med')))
await snap('small phone form')
await scrollCheck('small phone form')
await click(t('tab-history'))
await snap('small phone history')

await page.setViewportSize({ width: 390, height: 844 })
// Empty state: simulate a brand-new account via the store.
await click(t('tab-today'))
await page.evaluate(async () => {
  const m = await import('/src/data/store.js')
  m.state.meds.splice(0)
  m.state.logs.splice(0)
  m.state.error = 'Couldn’t save: example error banner'
})
await snap('empty state with error banner')
await click('.error-banner .icon-btn')
await click(t('add-starters'))
await snap('starter meds added')
await page.evaluate(async () => {
  const m = await import('/src/data/store.js')
  m.state.meds.splice(0)
})
await click(t('add-first'))
await snap('add first med')

await browser.close()

// ---------- report ----------
const notClicked = [...seen.keys()].filter((d) => !clicked.has(d))
const dedup = [...new Set(issues)]
const report = [
  `Screens: ${shot}  ·  Issues: ${dedup.length}  ·  Console errors: ${consoleErrors.length}`,
  '',
  '## Issues',
  ...dedup,
  '',
  '## Console errors',
  ...consoleErrors,
  '',
  '## Controls seen but never clicked',
  ...notClicked.map((d) => `${d}  (first seen: ${seen.get(d)})`),
].join('\n')
writeFileSync(OUT + 'report.txt', report)
console.log(report)
