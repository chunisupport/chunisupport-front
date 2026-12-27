import test from 'node:test'
import { runSolidBrowserScript } from '../test/runSolidBrowserScript'
import { setupTestEnvironment } from '../test/setupTestEnvironment'

/**
 * ブラウザ向けSolidの実行条件で、登録状態を購読したままの認証状態変更を検証する。
 *
 * 検証コードでは次の値を利用できる。
 * - `players`: ユーザー名ごとのプレイヤーデータ。未登録は null。
 * - `held`: 応答を保留するユーザー名と、保留を解除する関数。
 * - `calls`: プロフィールを取得したユーザー名の一覧。
 * - `setup()`: 認証ライフサイクル監視と登録状態のPrimitiveを同じルートに生成する。
 * - `waitUntil(predicate)`: 条件を満たすまでquery更新通知を待つ。
 *
 * @param script - 認証状態を操作する検証コード。
 * @returns 検証終了時に解決するPromise。
 */
const runLifecycleTest = (script: string): Promise<void> => {
  setupTestEnvironment()
  return runSolidBrowserScript(`
import assert from 'node:assert/strict'
import { createQueryRoot } from './src/test/createQueryRoot.ts'
import { appQueryClient, waitForQueryNotifications } from './src/lib/queryClient.ts'
import { clearAuthenticatedUser, setAuthenticatedUser } from './src/stores/authSession.ts'
import { createAuthenticatedUserQueryLifecycle } from './src/hooks/createAuthenticatedUserQueryLifecycle.ts'
import { createPlayerDataStatus } from './src/hooks/createPlayerDataStatus.ts'

const players = { alice: { name: 'ALICE' }, bob: null }
const held = new Map()
const calls = []
globalThis.fetch = async (input) => {
  const username = String(input).match(/\\/internal\\/users\\/([^/?]+)/)?.[1]
  if (!(username in players)) throw new TypeError('unexpected request: ' + input)
  calls.push(username)
  if (held.has(username)) await new Promise((resolve) => held.set(username, resolve))
  return Response.json({ username, player: players[username] })
}
const waitUntil = async (predicate) => {
  for (let i = 0; i < 100 && !predicate(); i++) {
    await new Promise((resolve) => setImmediate(resolve))
    await waitForQueryNotifications()
  }
  assert.ok(predicate(), 'query did not settle')
}
const setup = () =>
  createQueryRoot((dispose) => {
    createAuthenticatedUserQueryLifecycle()
    return { dispose, ...createPlayerDataStatus() }
  }, appQueryClient)

${script}
`)
}

test('登録状態を表示したままログアウトすると、未ログインへ更新する', () =>
  runLifecycleTest(`
// Given: 登録済みのaliceで登録状態を表示している。
setAuthenticatedUser({ username: 'alice' })
const view = setup()
await waitUntil(() => view.noticeStatus() === 'registered')
assert.equal(view.ownUsername(), 'alice')

// When: 画面を開いたままログアウトする。
clearAuthenticatedUser()

// Then: 前の利用者の登録状態を残さず、未ログインになる。
await waitUntil(() => view.noticeStatus() === 'unauthenticated')
assert.equal(view.ownUsername(), undefined)
assert.deepEqual(calls, ['alice'])
view.dispose()
`))

test('登録状態を表示したまま別アカウントへ切り替えると、切り替え先の状態へ更新する', () =>
  runLifecycleTest(`
// Given: 登録済みのaliceで表示中。未登録のbobの応答は保留する。
setAuthenticatedUser({ username: 'alice' })
const view = setup()
await waitUntil(() => view.noticeStatus() === 'registered')
held.set('bob', undefined)

// When: bobへ切り替える。
setAuthenticatedUser({ username: 'bob' })
await waitUntil(() => held.get('bob'))
await waitForQueryNotifications()

// Then: 判定中はaliceの登録状態を見せず、判定後にbobの状態になる。
assert.equal(view.noticeStatus(), undefined)
assert.equal(view.ownUsername(), undefined)
held.get('bob')()
await waitUntil(() => view.noticeStatus() === 'unregistered')
assert.deepEqual(calls, ['alice', 'bob'])
view.dispose()
`))

test('取得中に別アカウントへ切り替えると、前の利用者の応答を採用しない', () =>
  runLifecycleTest(`
// Given: 登録済みのaliceの応答が保留中になっている。
held.set('alice', undefined)
setAuthenticatedUser({ username: 'alice' })
const view = setup()
await waitUntil(() => held.get('alice'))

// When: bobへ切り替えて判定が終わった後に、aliceの応答が届く。
setAuthenticatedUser({ username: 'bob' })
await waitUntil(() => view.noticeStatus() === 'unregistered')
held.get('alice')()
await new Promise((resolve) => setImmediate(resolve))
await waitForQueryNotifications()

// Then: bobの状態を維持する。
assert.equal(view.noticeStatus(), 'unregistered')
view.dispose()
`))
