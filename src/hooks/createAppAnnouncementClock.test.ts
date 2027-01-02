import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import test from 'node:test'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

/**
 * ブラウザ向け Solid の実行条件と固定した時計で、お知らせの時刻 Primitive を検証する。
 * 時計は 2026-12-01T11:59:00+09:00 から始まり、`mock.timers.tick(ms)` で進める。
 *
 * @param script - Primitive を操作する検証コード。
 * @returns 検証終了時に解決する Promise。
 */
const runBrowserTest = async (script: string): Promise<void> => {
  const { stderr } = await execFileAsync(process.execPath, [
    '--conditions=browser',
    '--import',
    './scripts/register-ts-extension-loader.mjs',
    '--disable-warning=ExperimentalWarning',
    '--input-type=module',
    '--eval',
    `
import assert from 'node:assert/strict'
import { mock } from 'node:test'
import { createMemo, createRoot, createSignal } from 'solid-js'
import { createAppAnnouncementClock } from './src/hooks/createAppAnnouncementClock.ts'
import { getAppAnnouncementStatus } from './src/pages/admin/adminAppAnnouncement.ts'
import { isAppAnnouncementExpired } from './src/utils/appAnnouncement.ts'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE
mock.timers.enable({ apis: ['Date', 'setTimeout'], now: Date.parse('2026-12-01T11:59:00+09:00') })

const createAnnouncement = (id, starts_at, expires_at, pinned = false) => ({
  id,
  kind: 'message',
  title: id,
  body: id,
  target_url: null,
  starts_at,
  expires_at,
  pinned,
  auto_popup: false,
  revision: 1,
})
const setup = (initial) =>
  createRoot((dispose) => {
    const [announcements, setAnnouncements] = createSignal(initial)
    const now = createAppAnnouncementClock(announcements)
    const visibleIds = createMemo(() =>
      (announcements() ?? []).filter((item) => !isAppAnnouncementExpired(item, now())).map(({ id }) => id)
    )
    const statuses = createMemo(() =>
      (announcements() ?? []).map((item) => getAppAnnouncementStatus(item, new Date(now())))
    )
    return { dispose, setAnnouncements, visibleIds, statuses }
  })

${script}
`,
  ])
  assert.equal(stderr, '')
}

test('再取得しなくても、固定のお知らせを含め終了時刻ちょうどに表示から外れること', async () => {
  await runBrowserTest(`
// Given: 正午に終わる固定のお知らせと、12:30に終わるお知らせ
const { visibleIds, dispose } = setup([
  createAnnouncement('pinned', '2026-12-01T00:00:00+09:00', '2026-12-01T12:00:00+09:00', true),
  createAnnouncement('normal', '2026-12-01T00:00:00+09:00', '2026-12-01T12:30:00+09:00'),
])
assert.deepEqual(visibleIds(), ['pinned', 'normal'])

// When & Then: 終了の直前までは表示し、終了時刻ちょうどに外す
mock.timers.tick(MINUTE - 1)
assert.deepEqual(visibleIds(), ['pinned', 'normal'])
mock.timers.tick(1)
assert.deepEqual(visibleIds(), ['normal'])
mock.timers.tick(30 * MINUTE)
assert.deepEqual(visibleIds(), [])
dispose()
`)
})

test('管理画面の配信状態が開始・終了時刻ちょうどに切り替わること', async () => {
  await runBrowserTest(`
// Given: 12:00から12:10まで配信するお知らせ
const { statuses, dispose } = setup([
  createAnnouncement('scheduled', '2026-12-01T12:00:00+09:00', '2026-12-01T12:10:00+09:00'),
])
assert.deepEqual(statuses(), ['scheduled'])

// When & Then
mock.timers.tick(MINUTE)
assert.deepEqual(statuses(), ['active'])
mock.timers.tick(10 * MINUTE)
assert.deepEqual(statuses(), ['ended'])
dispose()
`)
})

test('一覧が後から届いた場合も、その時点の時刻で判定して次の終了時刻を予約すること', async () => {
  await runBrowserTest(`
// Given: 未取得のまま画面を開いて11分が過ぎた（12:10）
const { setAnnouncements, visibleIds, statuses, dispose } = setup(undefined)
mock.timers.tick(11 * MINUTE)

// When
setAnnouncements([
  createAnnouncement('ended', '2026-12-01T00:00:00+09:00', '2026-12-01T12:05:00+09:00'),
  createAnnouncement('active', '2026-12-01T12:05:00+09:00', '2026-12-01T12:20:00+09:00'),
])

// Then
assert.deepEqual(visibleIds(), ['active'])
assert.deepEqual(statuses(), ['ended', 'active'])
mock.timers.tick(10 * MINUTE)
assert.deepEqual(visibleIds(), [])
dispose()
`)
})

test('setTimeoutの上限を超える先の終了時刻でも、その時刻まで表示し続けること', async () => {
  await runBrowserTest(`
// Given: 30日後に終わるお知らせ
const { visibleIds, dispose } = setup([
  createAnnouncement('long', '2026-12-01T00:00:00+09:00', '2026-12-31T11:59:00+09:00'),
])

// When & Then
mock.timers.tick(30 * DAY - 1)
assert.deepEqual(visibleIds(), ['long'])
mock.timers.tick(1)
assert.deepEqual(visibleIds(), [])
dispose()
`)
})

test('画面を離れたら予約を取り消すこと', async () => {
  await runBrowserTest(`
// Given
const cleared = []
const originalClearTimeout = globalThis.clearTimeout
globalThis.clearTimeout = (timer) => {
  cleared.push(timer)
  originalClearTimeout(timer)
}
const { dispose } = setup([
  createAnnouncement('active', '2026-12-01T00:00:00+09:00', '2026-12-01T12:00:00+09:00'),
])

// When
dispose()

// Then
assert.equal(cleared.length, 1)
assert.notEqual(cleared[0], undefined)
`)
})
