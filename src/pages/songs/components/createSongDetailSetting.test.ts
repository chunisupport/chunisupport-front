import test from 'node:test'
import { runSolidBrowserScript } from '../../../test/runSolidBrowserScript'

/**
 * ブラウザ向けSolidとQueryClientで非同期の楽曲設定を検証する。
 *
 * @param script - Signalと保存処理を操作する検証コード。
 * @returns 検証終了時に解決するPromise。
 */
const runBrowserTest = (script: string): Promise<void> =>
  runSolidBrowserScript(`
import assert from 'node:assert/strict'
import { createSignal } from 'solid-js'
import { createQueryRoot as createRoot } from './src/test/createQueryRoot.ts'
import { waitForQueryNotifications } from './src/lib/queryClient.ts'
import { createSongDetailSetting } from './src/pages/songs/components/createSongDetailSetting.ts'
const nextTask = () => new Promise((resolve) => setImmediate(resolve))
// 応答の処理を待った後、予約済みのquery更新通知が届くまで待つ。
const settle = async () => {
  await nextTask()
  await waitForQueryNotifications()
  await nextTask()
}
const messages = {
  loadError: 'load failed',
  saveError: 'save failed',
  queryKey: ({ username, songId }) => ['song-setting', username, songId],
}
${script}
`)

test('未ログイン中は取得せず、保存完了まで状態を維持して連打を防ぐ', async () => {
  await runBrowserTest(`
let loads = 0
let saves = 0
let finishSave
const view = createRoot((dispose) => {
  const [username, setUsername] = createSignal(undefined)
  const setting = createSongDetailSetting({
    username, songId: () => 'song-a', ...messages,
    load: async () => { loads++; return false },
    save: async () => { saves++; await new Promise((resolve) => { finishSave = resolve }) },
  })
  return { dispose, setting, setUsername }
})
assert.equal(loads, 0)
assert.equal(view.setting.disabled(), true)
view.setUsername('alice')
await settle()
assert.equal(view.setting.value(), false)
assert.equal(view.setting.disabled(), false)
const saving = view.setting.save(true)
await view.setting.save(true)
assert.equal(view.setting.value(), false)
assert.equal(view.setting.busy(), true)
assert.equal(saves, 1)
finishSave()
await saving
await settle()
assert.equal(view.setting.value(), true)
assert.equal(view.setting.busy(), false)
view.dispose()
`)
})

test('楽曲とユーザーを両方切り替えた後の古い保存結果を表示に反映しない', async () => {
  await runBrowserTest(`
// Given
let finishSave
const view = createRoot((dispose) => {
  const [songId, setSongId] = createSignal('song-a')
  const [username, setUsername] = createSignal('alice')
  const setting = createSongDetailSetting({
    username, songId, ...messages,
    load: async () => false,
    save: async () => new Promise((resolve) => { finishSave = resolve }),
  })
  return { dispose, setting, setSongId, setUsername }
})
await settle()
// When
const saving = view.setting.save(true)
view.setSongId('song-b')
view.setUsername('bob')
await settle()
finishSave()
await saving
// Then
assert.equal(view.setting.value(), false)
assert.equal(view.setting.errorMessage(), undefined)
view.dispose()
`)
})

for (const { label, switchSource } of [
  { label: '楽曲だけ', switchSource: "view.setSongId('song-b')" },
  { label: 'ユーザーだけ', switchSource: "view.setUsername('bob')" },
]) {
  test(`${label}を切り替えた後の設定値を古い保存結果で上書きしない`, async () => {
    await runBrowserTest(`
// Given: 切替前後で異なる設定値を返し、古い保存処理を保留する。
let finishSave
const view = createRoot((dispose) => {
  const [songId, setSongId] = createSignal('song-a')
  const [username, setUsername] = createSignal('alice')
  const setting = createSongDetailSetting({
    username, songId, ...messages,
    load: async (source) => source.songId === 'song-a' && source.username === 'alice' ? 'initial' : 'current',
    save: async () => new Promise((resolve) => { finishSave = resolve }),
  })
  return { dispose, setting, setSongId, setUsername }
})
await settle()
assert.equal(view.setting.value(), 'initial')

// When: 保存中に一方の識別子だけを変更し、新しい設定値を読み込む。
const saving = view.setting.save('stale')
${switchSource}
await settle()
assert.equal(view.setting.value(), 'current')
finishSave()
await saving

// Then: 古い保存結果ではなく、切替後の設定値を表示する。
assert.equal(view.setting.value(), 'current')
assert.equal(view.setting.errorMessage(), undefined)
view.dispose()
`)
  })
}

test('ULTIMA専用設定の保存失敗時は通常設定を維持し、再試行できる', async () => {
  await runBrowserTest(`
let fail = true
const view = createRoot((dispose) => ({
  dispose,
  setting: createSongDetailSetting({
    username: () => 'alice', songId: () => 'song-a', ...messages,
    load: async () => ({ normal: true, ultima: false }),
    save: async () => { if (fail) throw new Error('network') },
  }),
}))
await settle()
await view.setting.save({ normal: true, ultima: true })
assert.deepEqual(view.setting.value(), { normal: true, ultima: false })
assert.equal(view.setting.errorMessage(), messages.saveError)
assert.equal(view.setting.disabled(), false)
fail = false
await view.setting.save({ normal: true, ultima: true })
await settle()
assert.deepEqual(view.setting.value(), { normal: true, ultima: true })
assert.equal(view.setting.errorMessage(), undefined)
view.dispose()
`)
})

test('取得失敗時は未解禁設定の保存を実行しない', async () => {
  await runBrowserTest(`
let saves = 0
const view = createRoot((dispose) => ({
  dispose,
  setting: createSongDetailSetting({
    username: () => 'alice', songId: () => 'song-a', ...messages,
    load: async () => { throw new Error('network') },
    save: async () => { saves++ },
  }),
}))
await settle()
assert.equal(view.setting.errorMessage(), messages.loadError)
assert.equal(view.setting.disabled(), true)
await view.setting.save(true)
assert.equal(saves, 0)
view.dispose()
`)
})

test('プレイヤーデータ未連携時はエラー表示せず操作不可にし、保存を実行しない', async () => {
  await runBrowserTest(`
let saves = 0
const view = createRoot((dispose) => {
  const [songId, setSongId] = createSignal('song-a')
  const setting = createSongDetailSetting({
    username: () => 'alice', songId, ...messages,
    load: async () => { throw Object.assign(new Error('not linked'), { status: 404, code: 'player_not_linked' }) },
    save: async () => { saves++ },
  })
  return { dispose, setting, setSongId }
})
await settle()
assert.equal(view.setting.playerNotLinked(), true)
assert.equal(view.setting.errorMessage(), undefined)
assert.equal(view.setting.disabled(), true)
await view.setting.save(true)
assert.equal(saves, 0)
view.setSongId('song-b')
assert.equal(view.setting.playerNotLinked(), false)
view.dispose()
`)
})

test('未ログイン中の保存は実行せずエラーを投げない', async () => {
  await runBrowserTest(`
// Given: 未ログインで設定が存在しない状態。
let saves = 0
const view = createRoot((dispose) => {
  const [username] = createSignal(undefined)
  const setting = createSongDetailSetting({
    username, songId: () => 'song-a', ...messages,
    load: async () => false,
    save: async () => { saves++ },
  })
  return { dispose, setting }
})
await settle()
// When: 未ログインのまま保存を試みる。
await view.setting.save(true)
// Then: 保存は実行されずエラーにもならない。
assert.equal(saves, 0)
assert.equal(view.setting.errorMessage(), undefined)
view.dispose()
`)
})

test('破棄後に失敗した保存のエラーを表示に反映しない', async () => {
  await runBrowserTest(`
// Given: 保存中の設定を破棄待ちにする。
let failSave
const view = createRoot((dispose) => ({
  dispose,
  setting: createSongDetailSetting({
    username: () => 'alice', songId: () => 'song-a', ...messages,
    load: async () => 'initial',
    save: async () => { await new Promise((_, reject) => { failSave = reject }) },
  }),
}))
await settle()
const saving = view.setting.save('next')
await settle()
// When: 破棄後に保存が失敗する。
view.dispose()
failSave(new Error('network'))
await saving
// Then: 破棄済みのエラーを表示しない。
assert.equal(view.setting.errorMessage(), undefined)
`)
})
