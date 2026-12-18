import test from 'node:test'
import { runSolidBrowserScript } from '../test/runSolidBrowserScript'
import { setupTestEnvironment } from '../test/setupTestEnvironment'

/**
 * ブラウザ向けSolidの実行条件で全楽曲レコードPrimitiveを検証する。
 *
 * 検証コードでは次の値を利用できる。
 * - `server`: APIの応答を制御する値。`revision` は楽曲マスタの変更世代、
 *   `failRevision` は変更世代の取得を失敗させるか、`releaseRevision()` は保留中の変更世代の応答を返す関数。
 *   `holdRevision` を true にすると、変更世代の応答を `releaseRevision()` まで保留する。
 * - `calls`: `revision` と `record` のAPI呼び出し回数。
 * - `setup()`: `alice` のレコードを取得するPrimitiveを生成し、`{ records, client, dispose }` を返す。
 * - `waitUntil(predicate)`: 条件を満たすまでquery更新通知を待つ。
 *
 * @param script - Primitiveを操作する検証コード。
 * @returns 検証終了時に解決するPromise。
 */
const runUserRecordQueryTest = (script: string): Promise<void> => {
  // APIモジュールの読み込みに必要な公開環境変数を、検証用の子プロセスへ引き継ぐ。
  setupTestEnvironment()
  return runSolidBrowserScript(`
import assert from 'node:assert/strict'
import { QueryClient } from '@tanstack/solid-query'
import { createQueryRoot as createRoot } from './src/test/createQueryRoot.ts'
import { waitForQueryNotifications } from './src/lib/queryClient.ts'
import { createUserRecordQuery } from './src/hooks/createUserRecordQuery.ts'

const server = { revision: 1, failRevision: false, holdRevision: false, releaseRevision: () => {} }
const calls = { revision: 0, record: 0 }
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
globalThis.fetch = async (input) => {
  const url = String(input)
  if (url.endsWith('/internal/songs/updated-at')) {
    calls.revision++
    if (server.holdRevision) await new Promise((resolve) => (server.releaseRevision = resolve))
    if (server.failRevision) return json({ detail: 'error' }, 500)
    return json({ updated_at: null, revision: server.revision })
  }
  if (url.endsWith('/internal/users/alice/record')) {
    calls.record++
    return json({ meta: { updated_at: 'call-' + calls.record }, standard: [] })
  }
  throw new TypeError('unexpected request: ' + url)
}

const nextTask = () => new Promise((resolve) => setImmediate(resolve))
const waitUntil = async (predicate) => {
  for (let i = 0; i < 100 && !predicate(); i++) {
    await nextTask()
    await waitForQueryNotifications()
  }
  assert.ok(predicate(), 'query did not settle')
}
const setup = () => {
  const client = new QueryClient()
  return createRoot(
    (dispose) => ({ records: createUserRecordQuery(() => 'alice'), client, dispose }),
    client
  )
}

${script}
`)
}

test('楽曲マスタの変更世代を確認するまではレコードを取得せず、読み込み中として扱う', () =>
  runUserRecordQueryTest(`
// Given: 変更世代の応答を保留する。
server.holdRevision = true
const { records, dispose } = setup()
await waitUntil(() => calls.revision === 1)

// When: 変更世代の応答を待っている。
// Then: レコードは取得せず、読み込み中になる。
assert.equal(calls.record, 0)
assert.equal(records.isLoading, true)
assert.equal(records.data, undefined)

// When: 変更世代の応答が届く。
server.releaseRevision()
await waitUntil(() => records.isSuccess)

// Then: レコードを取得し、読み込みが終わる。
assert.equal(calls.record, 1)
assert.equal(records.isLoading, false)
assert.equal(records.data.meta.updated_at, 'call-1')
dispose()
`))

test('楽曲マスタの変更世代が変わると、旧世代のレコードを使わず取り直す', () =>
  runUserRecordQueryTest(`
// Given: 変更世代1でレコードを取得済み。
const { records, client, dispose } = setup()
await waitUntil(() => records.isSuccess)
assert.equal(records.data.meta.updated_at, 'call-1')

// When: 楽曲マスタが更新され、変更世代2を確認する。
server.revision = 2
await client.refetchQueries({ queryKey: ['songs', 'updated-at'] })
await waitUntil(() => calls.record === 2 && records.isSuccess)

// Then: 新しい変更世代のレコードを参照する。
assert.equal(records.data.meta.updated_at, 'call-2')
dispose()
`))

test('楽曲マスタの変更世代を確認できなくてもレコードを取得する', () =>
  runUserRecordQueryTest(`
// Given: 変更世代の取得が失敗する。
server.failRevision = true

// When: レコードを取得する。
const { records, dispose } = setup()
await waitUntil(() => records.isSuccess)

// Then: 変更世代なしでレコードを取得する。
assert.equal(calls.record, 1)
assert.equal(records.isLoading, false)
dispose()
`))

test('楽曲マスタの変更世代の再確認に失敗すると、前回の世代を使わずレコードを取り直す', () =>
  runUserRecordQueryTest(`
// Given: 変更世代1でレコードを取得済み。
const { records, client, dispose } = setup()
await waitUntil(() => records.isSuccess)
assert.equal(records.data.meta.updated_at, 'call-1')

// When: 変更世代の再確認が失敗する。
server.failRevision = true
await client.refetchQueries({ queryKey: ['songs', 'updated-at'] })
await waitUntil(() => calls.record === 2 && records.isSuccess)

// Then: 変更世代を確認できなかった場合のキーでレコードを取り直す。
assert.equal(records.data.meta.updated_at, 'call-2')
dispose()
`))
