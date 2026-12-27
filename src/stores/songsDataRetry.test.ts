import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import test from 'node:test'
import { promisify } from 'node:util'
import { setupTestEnvironment } from '../test/setupTestEnvironment'

const execFileAsync = promisify(execFile)

/**
 * ブラウザ向け Solid の実行条件で共有楽曲 store を検証する。
 * 楽曲一覧 API (`songsPath`) への `fetch` は1回目だけ通信エラーにし、以降は成功させる。
 * それ以外の API は通信エラーにして、キャッシュを経由しない取得経路に固定する。
 *
 * @param script - `store`・`calls()`・`flush()`・`waitUntil()` を使う検証コード。
 * @param songsPath - 失敗させる楽曲一覧 API のパス。
 * @returns 検証終了時に解決する Promise。
 */
const runBrowserTest = async (script: string, songsPath: string): Promise<void> => {
  setupTestEnvironment()
  const { stderr } = await execFileAsync(process.execPath, [
    '--conditions=browser',
    '--import',
    './scripts/register-ts-extension-loader.mjs',
    '--disable-warning=ExperimentalWarning',
    '--input-type=module',
    '--eval',
    `
import assert from 'node:assert/strict'

let songsCalls = 0
globalThis.fetch = async (input) => {
  const url = String(input)
  if (url.endsWith(${JSON.stringify(songsPath)})) {
    songsCalls += 1
    if (songsCalls === 1) throw new TypeError('network error')
    return new Response(JSON.stringify({ songs: [{ title: 'A' }] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }
  throw new TypeError('network error')
}

const { useSongsData } = await import('./src/stores/songsData.ts')
const store = useSongsData()
const calls = () => songsCalls
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))
const waitUntil = async (predicate, timeoutMs = 5000) => {
  // 検証コードが Date.now を固定しても、タイムアウトが働くようにする。
  const deadline = performance.now() + timeoutMs
  while (!predicate()) {
    if (performance.now() > deadline) assert.fail('store did not settle')
    await flush()
  }
}

${script}
`,
  ])

  assert.equal(stderr, '')
}

test('通常楽曲の初回取得に失敗した後、再度ensureすると再取得して復帰すること', async () => {
  await runBrowserTest(
    `
// Given: 初回取得が失敗している
store.ensureSongsLoaded()
await waitUntil(() => store.songsResponse.state === 'errored')
assert.equal(calls(), 1)

// When: 別画面から再度取得を要求する
store.ensureSongsLoaded()
await waitUntil(() => store.songsResponse.state === 'ready')

// Then: 再取得され、成功済みなら追加の取得は行わない
assert.equal(calls(), 2)
assert.deepEqual(store.songsResponse()?.songs, [{ title: 'A' }])
store.ensureSongsLoaded()
await flush()
assert.equal(calls(), 2)
`,
    '/internal/songs'
  )
})

test("WORLD'S END楽曲の初回取得に失敗した後、再度ensureすると再取得して復帰すること", async () => {
  await runBrowserTest(
    `
// Given: 初回取得が失敗している
store.ensureWorldsendSongsLoaded()
await waitUntil(() => store.worldsendSongsResponse.state === 'errored')
assert.equal(calls(), 1)

// When: 別画面から再度取得を要求する
store.ensureWorldsendSongsLoaded()
await waitUntil(() => store.worldsendSongsResponse.state === 'ready')

// Then: 再取得され、成功済みなら追加の取得は行わない
assert.equal(calls(), 2)
assert.deepEqual(store.worldsendSongsResponse()?.songs, [{ title: 'A' }])
store.ensureWorldsendSongsLoaded()
await flush()
assert.equal(calls(), 2)
`,
    '/internal/worldsend-songs'
  )
})

test('先行表示した旧要求が後で失敗しても新しい楽曲で画像を生成できる', async () => {
  await runBrowserTest(
    `
await import('fake-indexeddb/auto')
const { replaceCachedSongs } = await import('./src/repositories/songCacheRepository.ts')
const cached = { id: 'a', title: 'Old', unlock_required: false, name_folder_code: 'NUMBER' }
await replaceCachedSongs([cached], 1)
let rejectOld
let songRequests = 0
globalThis.fetch = async input => {
  if (String(input).endsWith('/updated-at')) return Response.json({ revision: 2 })
  if (++songRequests === 1) return new Promise((_, reject) => { rejectOld = reject })
  return Response.json({songs:[{...cached, title:'New'}]})
}
store.ensureSongsLoaded()
await waitUntil(() => rejectOld && store.songsResponse.latest?.songs[0]?.title === 'Old')
await store.refreshSongs()
rejectOld(new TypeError('offline'))
await flush()
assert.equal(store.songsResponse.latest.songs[0].title, 'New')
assert.equal(store.songsRevalidationFailed(), false)
`,
    '/internal/songs'
  )
})

for (const shouldFail of [false, true]) {
  test(`通常楽曲は再検証の完了前に表示でき、再検証${shouldFail ? '失敗時も表示を維持' : '成功時は外部更新を反映'}すること`, async () => {
    await runBrowserTest(
      `
// Given: 表示可能なキャッシュがあり、更新日時 API の応答は保留されている。
await import('fake-indexeddb/auto')
const { replaceCachedSongs } = await import('./src/repositories/songCacheRepository.ts')
const cachedSong = { id: 'cached', title: 'Cached', unlock_required: false, name_folder_code: 'NUMBER' }
const fetchedSong = { ...cachedSong, title: 'Updated' }
await replaceCachedSongs([cachedSong], 'old')
let resolveUpdatedAt
const updatedAtResponse = new Promise((resolve) => { resolveUpdatedAt = resolve })
globalThis.fetch = async (input) => {
  if (String(input).endsWith('/updated-at')) return updatedAtResponse
  if (${shouldFail}) throw new TypeError('network error')
  return Response.json({ songs: [fetchedSong] })
}

// When: 更新日時の応答前にキャッシュを表示する。
store.ensureSongsLoaded()
await waitUntil(() => !store.isSongsLoading())
assert.deepEqual(store.songsResponse().songs, [cachedSong])
assert.equal(store.songsResponse.loading, true)
resolveUpdatedAt(Response.json({ updated_at: 'new' }))

// Then: 取得成功時は最新楽曲へ差し替え、失敗時はキャッシュ表示を維持する。
await waitUntil(() => !store.songsResponse.loading)
assert.deepEqual(store.songsResponse().songs, [${shouldFail ? 'cachedSong' : 'fetchedSong'}])
assert.equal(store.songsResponse.error, undefined)
assert.equal(store.songsRevalidationFailed(), ${shouldFail})
${
  shouldFail
    ? `
// When: 通信復旧後に同じ store を再度利用する。
globalThis.fetch = async () => Response.json({ songs: [fetchedSong] })
store.ensureSongsLoaded()
await waitUntil(() => !store.songsResponse.loading)
// Then: 背景再検証の失敗からも最新データへ復帰する。
assert.equal(store.songsRevalidationFailed(), false)
assert.deepEqual(store.songsResponse().songs, [fetchedSong])
`
    : ''
}
`,
      '/internal/songs'
    )
  })
}

test('共有storeとTanStack Queryの楽曲一覧queryは同じキャッシュを参照すること', async () => {
  await runBrowserTest(
    `
// Given: 初回取得は失敗し、2回目以降は成功する楽曲一覧API。
const { appQueryClient } = await import('./src/lib/queryClient.ts')
const { standardSongsQueryOptions, songListQueryKeys } = await import('./src/queries/songs.ts')

// When: storeから取得を要求し、失敗後に再要求して成功させる。
store.ensureSongsLoaded()
await waitUntil(() => store.songsResponse.state === 'errored')
store.ensureSongsLoaded()
await waitUntil(() => store.songsResponse.state === 'ready')

// Then: queryキャッシュにも同じ一覧が入り、queryから取得しても追加の通信は発生しない。
assert.deepEqual(appQueryClient.getQueryData(songListQueryKeys.standard())?.songs, [{ title: 'A' }])
const fromQuery = await appQueryClient.query(standardSongsQueryOptions())
assert.deepEqual(fromQuery.songs, [{ title: 'A' }])
assert.equal(calls(), 2)
`,
    '/internal/songs'
  )
})

test('キャッシュがない初回取得中に楽曲を更新すると、更新前の応答を採用せず再取得すること', async () => {
  await runBrowserTest(
    `
// Given: キャッシュがなく、初回の楽曲一覧取得は応答待ちになっている。
let resolveFirst
let songRequests = 0
globalThis.fetch = async (input) => {
  if (String(input).endsWith('/updated-at')) return Response.json({ updated_at: null, revision: 1 })
  songRequests += 1
  if (songRequests === 1) return new Promise((resolve) => { resolveFirst = resolve })
  return Response.json({ songs: [{ title: 'New' }] })
}
store.ensureSongsLoaded()
await waitUntil(() => resolveFirst)

// When: 初回取得中に楽曲更新後の再取得を行い、その後に古い応答を返す。
const refreshing = store.refreshSongs()
resolveFirst(Response.json({ songs: [{ title: 'Old' }] }))
await refreshing
await flush()

// Then: 一覧APIを再度呼び、更新後の一覧を表示する。
assert.equal(songRequests, 2)
assert.deepEqual(store.songsResponse()?.songs, [{ title: 'New' }])
`,
    '/internal/songs'
  )
})

test('store経由で要求していない画面が取得した一覧も、楽曲更新後は再取得されること', async () => {
  await runBrowserTest(
    `
// Given: コース画面などがstoreを経由せずにqueryから一覧を取得済み。
const { appQueryClient } = await import('./src/lib/queryClient.ts')
const { standardSongsQueryOptions } = await import('./src/queries/songs.ts')
let title = 'Old'
globalThis.fetch = async (input) => {
  if (String(input).endsWith('/updated-at')) return Response.json({ updated_at: null, revision: 1 })
  return Response.json({ songs: [{ title }] })
}
assert.deepEqual((await appQueryClient.query(standardSongsQueryOptions())).songs, [{ title: 'Old' }])

// When: 楽曲更新後の再取得を行ってから、storeで初めて一覧を要求する。
title = 'New'
await store.refreshSongs()
store.ensureSongsLoaded()
await waitUntil(() => store.songsResponse.state === 'ready')

// Then: 更新前の一覧を使い続けず、更新後の一覧を取得する。
assert.deepEqual(store.songsResponse()?.songs, [{ title: 'New' }])
`,
    '/internal/songs'
  )
})

test('他画面のqueryが再検証に失敗した一覧は、storeの初回要求で再取得されること', async () => {
  await runBrowserTest(
    `
// Given: 表示可能なキャッシュがあり、コース画面などがstoreを経由せずに取得して再検証に失敗している。
await import('fake-indexeddb/auto')
const { replaceCachedSongs } = await import('./src/repositories/songCacheRepository.ts')
const { appQueryClient } = await import('./src/lib/queryClient.ts')
const { standardSongsQueryOptions } = await import('./src/queries/songs.ts')
const cachedSong = { id: 'cached', title: 'Cached', unlock_required: false, name_folder_code: 'NUMBER' }
const fetchedSong = { ...cachedSong, title: 'Updated' }
await replaceCachedSongs([cachedSong], 1)
let online = false
globalThis.fetch = async (input) => {
  if (!online) throw new TypeError('network error')
  if (String(input).endsWith('/updated-at')) return Response.json({ updated_at: null, revision: 2 })
  return Response.json({ songs: [fetchedSong] })
}
const failed = await appQueryClient.query(standardSongsQueryOptions())
assert.equal(failed.revalidationFailed, true)

// When: 通信復旧後に、storeから初めて一覧を要求する。
online = true
store.ensureSongsLoaded()
await waitUntil(() => store.songsResponse.state === 'ready' && !store.songsRevalidationFailed())

// Then: キャッシュのまま止まらず、最新の一覧を取得する。
assert.deepEqual(store.songsResponse()?.songs, [fetchedSong])
`,
    '/internal/songs'
  )
})

test('タブ復帰と定期確認で楽曲の削除・復活を反映し、通信失敗後にも復帰すること', async () => {
  await runBrowserTest(
    `
const { appQueryClient } = await import('./src/lib/queryClient.ts')
const { QueryObserver } = await import('@tanstack/solid-query')
let revision = 1
let failRevision = false
let failSongs = false
let rateLimited = false
let pendingSongs
let callsToCheck = 0
let callsToSongs = 0
let callsToWorldsend = 0
let callsToRecord = 0

globalThis.fetch = async (input) => {
  const url = String(input)
  if (url.endsWith('/internal/songs/updated-at')) {
    callsToCheck++
    if (rateLimited) return new Response(null, { status: 429 })
    if (failRevision) throw new TypeError('network error')
    return Response.json({ updated_at: null, revision })
  }
  const songs = revision === 2 ? [] : [{ title: 'A' }]
  if (url.endsWith('/internal/worldsend-songs')) {
    callsToWorldsend++
    // 通常楽曲の失敗が先に確定し、再検証がまだ続いている状態を作る。
    if (failSongs) await new Promise((resolve) => setTimeout(resolve, 20))
    return Response.json({ songs })
  }
  assert.ok(url.endsWith('/internal/songs'), url)
  callsToSongs++
  if (failSongs) throw new TypeError('list error')
  if (revision === 2) {
    return new Promise((resolve) => { pendingSongs = () => resolve(Response.json({ songs })) })
  }
  return Response.json({ songs })
}

const recordObserver = new QueryObserver(appQueryClient, {
  queryKey: ['users', 'alice', 'record'],
  queryFn: async () => ({ revision, call: ++callsToRecord }),
})
const unsubscribe = recordObserver.subscribe(() => {})
await waitUntil(() => recordObserver.getCurrentResult().isSuccess)
store.ensureSongsLoaded()
store.ensureWorldsendSongsLoaded()
await waitUntil(() => store.songsResponse.state === 'ready' && store.worldsendSongsResponse.state === 'ready')

let poll
globalThis.__FRONTEND_BUILD_ID__ = 'test'
globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'visible' })
globalThis.window = Object.assign(new EventTarget(), {
  setInterval: (callback) => { poll = callback; return 1 },
  clearInterval: () => { poll = undefined },
})
// 実時間の経過で確認の抑制期限が変わらないよう、時刻を固定して明示的に進める。
let now = Date.now()
Date.now = () => now
const stop = store.watchCatalog()
await waitUntil(() => callsToCheck === 2 && appQueryClient.isFetching() === 0)
await flush()
assert.equal(callsToCheck, 2)
assert.equal(callsToSongs, 1)
assert.equal(callsToWorldsend, 1)
assert.equal(callsToRecord, 1)

window.dispatchEvent(new Event('focus'))
assert.equal(callsToCheck, 2)
document.visibilityState = 'hidden'
now += 60_000
await poll()
assert.equal(callsToCheck, 2)
revision = 2
document.visibilityState = 'visible'
document.dispatchEvent(new Event('visibilitychange'))
await waitUntil(() => pendingSongs)
assert.equal(store.isCalculationSongsLoading(), true)
assert.equal(store.songCount(), undefined)
assert.deepEqual(store.songsResponse().songs, [{ title: 'A' }])

pendingSongs()
await waitUntil(() => !store.isCalculationSongsLoading())
assert.deepEqual(store.songsResponse().songs, [])
assert.deepEqual(store.worldsendSongsResponse().songs, [])
assert.equal(recordObserver.getCurrentResult().data.revision, 2)

// 画面の状態は再検証の途中でも変わるため、poll() が返す Promise で再検証の完了を待つ。
for (let cycle = 1; cycle <= 3; cycle++) {
  const songsBeforeFailure = [...store.songsResponse().songs]
  failRevision = true
  now += 60_000
  await poll()
  assert.ok(store.calculationSongsError())
  assert.deepEqual(store.songsResponse().songs, songsBeforeFailure)

  failRevision = false
  failSongs = true
  revision = 2 + cycle
  now += 60_000
  await poll()
  assert.equal(store.songsResponse.state, 'errored')
  assert.equal(store.isCalculationSongsLoading(), false)
  assert.equal(store.songCount(), undefined)
  assert.deepEqual(store.songsResponse().songs, songsBeforeFailure)

  failSongs = false
  now += 60_000
  await poll()
  assert.equal(store.songCount(), 1)
  assert.deepEqual(store.worldsendSongsResponse().songs, [{ title: 'A' }])
  assert.equal(recordObserver.getCurrentResult().data.revision, revision)

  rateLimited = true
  now += 60_000
  await poll()
  assert.equal(store.calculationSongsError()?.status, 429)
  const callsAtLimit = callsToCheck
  rateLimited = false
  now += 59_999
  document.dispatchEvent(new Event('visibilitychange'))
  await poll()
  assert.equal(callsToCheck, callsAtLimit)
  now += 1
  await poll()
  assert.equal(store.calculationSongsError(), undefined)
  assert.equal(callsToCheck, callsAtLimit + 1)
  assert.equal(callsToRecord, 2 + cycle * 2)
}

stop()
unsubscribe()
assert.equal(poll, undefined)
`,
    '/internal/songs'
  )
})

test('一覧の読み込み後に別の取得が新しい変更世代を記録しても、一覧が古ければタブ復帰時に再取得すること', async () => {
  await runBrowserTest(
    `
// Given: 変更世代1の一覧を非表示のタブで読み込み、レーティングも取得済み。
await import('fake-indexeddb/auto')
const { replaceCachedSongs } = await import('./src/repositories/songCacheRepository.ts')
const { appQueryClient } = await import('./src/lib/queryClient.ts')
const { songsUpdatedAtQueryOptions } = await import('./src/queries/masterData.ts')
const { QueryObserver } = await import('@tanstack/solid-query')
const oldSong = { id: 'a', title: 'Old', unlock_required: false, name_folder_code: 'NUMBER' }
await replaceCachedSongs([oldSong], 1)
let revision = 1
let callsToSongs = 0
globalThis.fetch = async (input) => {
  if (String(input).endsWith('/internal/songs/updated-at')) {
    return Response.json({ updated_at: null, revision })
  }
  callsToSongs++
  return Response.json({ songs: [{ ...oldSong, title: 'New' }] })
}
const ratingObserver = new QueryObserver(appQueryClient, {
  queryKey: ['users', 'alice', 'rating'],
  queryFn: async () => ({ revision }),
})
const unsubscribe = ratingObserver.subscribe(() => {})
globalThis.__FRONTEND_BUILD_ID__ = 'test'
globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'hidden' })
globalThis.window = Object.assign(new EventTarget(), {
  setInterval: () => 1,
  clearInterval: () => {},
})
const stop = store.watchCatalog()
store.ensureSongsLoaded()
await waitUntil(
  () => store.songsResponse.state === 'ready' && ratingObserver.getCurrentResult().isSuccess
)
assert.equal(store.songsResponse().songs[0].title, 'Old')

// When: 非表示の間に楽曲が更新され、レコード取得などが新しい変更世代を記録してからタブへ戻る。
revision = 2
await appQueryClient.fetchQuery({ ...songsUpdatedAtQueryOptions(), staleTime: 0 })
document.visibilityState = 'visible'
document.dispatchEvent(new Event('visibilitychange'))

// Then: 一覧を取得したときの変更世代と比べて変更を検知し、一覧とレーティングを再取得する。
await waitUntil(
  () => store.songsResponse().songs[0].title === 'New' && !store.isCalculationSongsLoading()
)
assert.equal(callsToSongs, 1)
assert.equal(ratingObserver.getCurrentResult().data.revision, 2)
stop()
unsubscribe()
`,
    '/internal/songs'
  )
})

test('楽曲更新後に一覧だけが最新になっても、次の確認で関連レコードを再取得すること', async () => {
  await runBrowserTest(
    `
// Given: 変更世代1の一覧とレコードを取得し、変更の監視を始めている。
await import('fake-indexeddb/auto')
const { replaceCachedSongs } = await import('./src/repositories/songCacheRepository.ts')
const { appQueryClient } = await import('./src/lib/queryClient.ts')
const { songListQueryKeys } = await import('./src/queries/songs.ts')
const { QueryObserver } = await import('@tanstack/solid-query')
const song = { id: 'a', title: 'A', unlock_required: false, name_folder_code: 'NUMBER' }
await replaceCachedSongs([song], 1)
let revision = 1
let callsToCheck = 0
globalThis.fetch = async (input) => {
  if (String(input).endsWith('/internal/songs/updated-at')) {
    callsToCheck++
    return Response.json({ updated_at: null, revision })
  }
  return Response.json({ songs: [song] })
}
const recordObserver = new QueryObserver(appQueryClient, {
  queryKey: ['users', 'alice', 'record'],
  queryFn: async () => ({ revision }),
  staleTime: Infinity,
})
const unsubscribe = recordObserver.subscribe(() => {})
let poll
globalThis.__FRONTEND_BUILD_ID__ = 'test'
globalThis.document = Object.assign(new EventTarget(), { visibilityState: 'visible' })
globalThis.window = Object.assign(new EventTarget(), {
  setInterval: (callback) => { poll = callback; return 1 },
  clearInterval: () => { poll = undefined },
})
const realNow = Date.now
let offset = 0
Date.now = () => realNow() + offset
store.ensureSongsLoaded()
await waitUntil(
  () => store.songsResponse.state === 'ready' && recordObserver.getCurrentResult().isSuccess
)
const checksBeforeWatch = callsToCheck
const stop = store.watchCatalog()
await waitUntil(
  () => callsToCheck === checksBeforeWatch + 1 && appQueryClient.isFetching() === 0
)
await flush()

// When: 楽曲の更新後に、一覧だけを変更世代2で取り直してから定期確認する。
revision = 2
appQueryClient.setQueryData(songListQueryKeys.standard(), {
  songs: [song],
  revalidationFailed: false,
  revision: 2,
})
offset += 60_000
await poll()

// Then: 関連レコードにも変更を反映する。
assert.equal(recordObserver.getCurrentResult().data.revision, 2)
stop()
unsubscribe()
`,
    '/internal/songs'
  )
})
