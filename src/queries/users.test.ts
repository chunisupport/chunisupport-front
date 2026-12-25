import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { onlineManager, QueryObserver } from '@tanstack/solid-query'
import { appQueryClient } from '../lib/queryClient'
import { clearAuthenticatedUser, resetAuthSession } from '../stores/authSession'
import { installFetchRecorder, loadTestModule } from '../test/setupTestEnvironment'

beforeEach(() => appQueryClient.clear())
afterEach(() => appQueryClient.clear())

/**
 * テスト用環境を準備してユーザーqueryを読み込む。
 * @returns ユーザーqueryモジュール。
 */
const loadUsersApi = () => loadTestModule(() => import('./users.ts'))

test('同じプロフィールの未解禁楽曲を共有し、保存後の無効化で両タブの結果を更新する', async (t) => {
  // Given: 通常レコードとOVER POWERが同じプロフィールを購読している。
  let items: { id: string; title: string; is_ultima: boolean }[] = []
  const calls = installFetchRecorder((input) => {
    assert.equal(String(input), 'http://localhost:3000/internal/users/alice/locked-songs')
    return Response.json({ items })
  })
  const { userLockedSongsQueryOptions, userQueryKeys } = await loadUsersApi()
  const options = userLockedSongsQueryOptions('alice', 'alice')
  const records = new QueryObserver(appQueryClient, options)
  const overPower = new QueryObserver(appQueryClient, options)
  t.after(records.subscribe(() => undefined))
  t.after(overPower.subscribe(() => undefined))
  await appQueryClient.query(options)
  assert.equal(calls.length, 1)

  // When: 未解禁設定の保存後と同じキーを無効化する。
  items = [{ id: 'song-1', title: 'Song', is_ultima: false }]
  await appQueryClient.invalidateQueries({ queryKey: userQueryKeys.lockedSongs('alice') })

  // Then: 両方が再取得結果を参照し、別の閲覧者とはキャッシュを共有しない。
  assert.equal(calls.length, 2)
  assert.deepEqual(records.getCurrentResult().data, { items })
  assert.deepEqual(overPower.getCurrentResult().data, { items })
  const otherViewer = userLockedSongsQueryOptions('alice', 'bob')
  assert.equal(appQueryClient.getQueryData(otherViewer.queryKey), undefined)
})

test('未解禁楽曲は後から開いたタブで再取得せず、取得失敗後に開いたタブでは取得し直す', async (t) => {
  // Given: 最初の取得だけ失敗する。
  let shouldFail = true
  const calls = installFetchRecorder(() =>
    shouldFail ? Response.json({}, { status: 500 }) : Response.json({ items: [] })
  )
  const { userLockedSongsQueryOptions } = await loadUsersApi()
  const options = userLockedSongsQueryOptions('alice', null)
  /** @returns 新しく開いたタブの購読。 */
  const openTab = () => {
    const observer = new QueryObserver(appQueryClient, options)
    t.after(observer.subscribe(() => undefined))
    return observer
  }
  /** @returns 進行中の取得の完了。 */
  const waitForFetch = () => appQueryClient.query(options).catch(() => undefined)
  openTab()
  await waitForFetch()
  const failedCallCount = calls.length

  // When: 失敗後に2つ目のタブを開く。
  shouldFail = false
  const second = openTab()
  assert.equal(second.getCurrentResult().fetchStatus, 'fetching')
  await waitForFetch()

  // Then: 取得し直した結果を、その後に開いたタブは再取得せずに使う。
  const succeededCallCount = calls.length
  assert.ok(succeededCallCount > failedCallCount)
  const third = openTab()
  assert.equal(third.getCurrentResult().fetchStatus, 'idle')
  assert.deepEqual(third.getCurrentResult().data, { items: [] })
  assert.equal(calls.length, succeededCallCount)
})

test('fetchUserUpdatedAtは同じユーザーへの同時呼び出しを1リクエストにまとめること', async () => {
  // Given
  const responseBody = { updated_at: '2026-07-06T00:00:00Z', stats_revision: 1 }
  let fetchCount = 0
  installFetchRecorder(async (input) => {
    assert.equal(String(input), 'http://localhost:3000/internal/users/alice/updated-at')
    fetchCount += 1
    await new Promise((resolve) => setTimeout(resolve, 10))
    return Response.json(responseBody)
  })
  const { fetchUserUpdatedAt } = await loadUsersApi()

  // When
  const [first, second] = await Promise.all([
    fetchUserUpdatedAt('alice'),
    fetchUserUpdatedAt('alice'),
  ])

  // Then
  assert.equal(fetchCount, 1)
  assert.equal(first, second)
  assert.deepEqual(first, responseBody)
})

test('fetchUserUpdatedAtは完了後の呼び出しで最新更新日時を再取得すること', async () => {
  // Given
  let fetchCount = 0
  installFetchRecorder(async () => {
    fetchCount += 1
    return Response.json({ updated_at: `updated-${fetchCount}`, stats_revision: fetchCount })
  })
  const { fetchUserUpdatedAt } = await loadUsersApi()

  // When
  const first = await fetchUserUpdatedAt('alice')
  const second = await fetchUserUpdatedAt('alice')

  // Then
  assert.equal(fetchCount, 2)
  assert.equal(first.updated_at, 'updated-1')
  assert.equal(second.updated_at, 'updated-2')
})

test('fetchUserUpdatedAtは失敗した同時リクエストの完了後に再試行できること', async () => {
  // Given
  let fetchCount = 0
  installFetchRecorder(async () => {
    fetchCount += 1
    if (fetchCount === 1) {
      await new Promise((resolve) => setTimeout(resolve, 10))
      throw new Error('network error')
    }
    return Response.json({ updated_at: '2026-07-06T00:00:00Z', stats_revision: 1 })
  })
  const { fetchUserUpdatedAt } = await loadUsersApi()

  // When
  const failedRequests = await Promise.allSettled([
    fetchUserUpdatedAt('alice'),
    fetchUserUpdatedAt('alice'),
  ])
  const retried = await fetchUserUpdatedAt('alice')

  // Then
  assert.equal(fetchCount, 2)
  assert.ok(failedRequests.every((result) => result.status === 'rejected'))
  assert.equal(retried.updated_at, '2026-07-06T00:00:00Z')
})

test('更新日時はユーザーごとに異なるqueryとして同時取得する', async () => {
  // Given: ユーザーごとに値が異なるAPI。
  const calls = installFetchRecorder((input) =>
    Response.json({ updated_at: String(input), stats_revision: 1 })
  )
  const { fetchUserUpdatedAt, userQueryKeys } = await loadUsersApi()

  // When: 別ユーザーを同時に取得する。
  const [alice, bob] = await Promise.all([fetchUserUpdatedAt('alice'), fetchUserUpdatedAt('bob')])

  // Then: ユーザー間でリクエストとキャッシュを共有しない。
  assert.equal(calls.length, 2)
  assert.notEqual(alice.updated_at, bob.updated_at)
  assert.deepEqual(userQueryKeys.updatedAt('alice'), ['users', 'alice', 'updated-at'])
})

test('fetchUserUpdatedAtはstats_revisionが欠損または不正なレスポンスをエラーにすること', async () => {
  // Given: 旧API相当で stats_revision を含まないレスポンス。
  installFetchRecorder(() => Response.json({ updated_at: '2026-07-06T00:00:00Z' }))
  const { fetchUserUpdatedAt } = await loadUsersApi()

  // When & Then: キャッシュ判定へ undefined を通さず TypeError で拒否する。
  await assert.rejects(() => fetchUserUpdatedAt('alice'), TypeError)
})

test('全楽曲レコードは同じユーザーのqueryで再利用し、破棄後は取得し直す', async (t) => {
  // Given: IndexedDBを介さず、呼び出すたびに更新日時が変わるレコードAPI。
  clearAuthenticatedUser()
  t.after(resetAuthSession)
  let fetchCount = 0
  installFetchRecorder((input) => {
    assert.equal(String(input), 'http://localhost:3000/internal/users/alice/record')
    fetchCount += 1
    return Response.json({ meta: { updated_at: `updated-${fetchCount}` }, standard: [] })
  })
  const { removeUserRecordQuery, userRecordQueryOptions } = await loadUsersApi()

  // When: 同じユーザーのレコードを再度要求し、スコア登録後と同様に破棄する。
  const first = await appQueryClient.query(userRecordQueryOptions('alice', 1))
  const reused = await appQueryClient.query(userRecordQueryOptions('alice', 1))
  removeUserRecordQuery(appQueryClient, 'alice')
  const refreshed = await appQueryClient.query(userRecordQueryOptions('alice', 1))

  // Then: 破棄前はキャッシュを共有し、破棄後に新しいデータを取得する。
  assert.equal(fetchCount, 2)
  assert.equal(first, reused)
  assert.equal(refreshed.meta.updated_at, 'updated-2')
})

test('取得中に全楽曲レコードを破棄すると、旧応答を使わず取り直した値を返す', async (t) => {
  // Given: 1回目の応答だけ手動で完了させるレコードAPI。
  clearAuthenticatedUser()
  t.after(resetAuthSession)
  let fetchCount = 0
  let releaseFirst: () => void = () => undefined
  installFetchRecorder(async () => {
    fetchCount += 1
    const updatedAt = `updated-${fetchCount}`
    if (fetchCount === 1) await new Promise<void>((resolve) => (releaseFirst = resolve))
    return Response.json({ meta: { updated_at: updatedAt }, standard: [] })
  })
  const { removeUserRecordQuery, userRecordQueryOptions } = await loadUsersApi()
  const { fetchQueryWithRestartOnRemoval } = await loadTestModule(
    () => import('./fetchQueryWithRestartOnRemoval.ts')
  )

  // When: プロフィールと同じ方法で取得中にqueryを破棄し、その後に旧応答を完了させる。
  const pending = fetchQueryWithRestartOnRemoval(userRecordQueryOptions('alice', 1))
  await new Promise((resolve) => setTimeout(resolve, 0))
  removeUserRecordQuery(appQueryClient, 'alice')
  releaseFirst()
  const result = await pending
  const cached = await appQueryClient.query(userRecordQueryOptions('alice', 1))

  // Then: 待機中の呼び出し元もキャッシュも、破棄後に取り直した応答になる。
  assert.equal(fetchCount, 2)
  assert.equal(result.meta.updated_at, 'updated-2')
  assert.equal(cached, result)
})

test('全楽曲レコードは楽曲マスタの変更世代が変わると取得し直し、破棄は全世代に及ぶ', async (t) => {
  // Given: IndexedDBを介さず、呼び出すたびに更新日時が変わるレコードAPI。
  clearAuthenticatedUser()
  t.after(resetAuthSession)
  let fetchCount = 0
  installFetchRecorder(() => {
    fetchCount += 1
    return Response.json({ meta: { updated_at: `updated-${fetchCount}` }, standard: [] })
  })
  const { removeUserRecordQuery, userQueryKeys, userRecordQueryOptions } = await loadUsersApi()

  // When: 楽曲マスタの変更世代1と2でレコードを取得してから、ユーザーのレコードを破棄する。
  const beforeUpdate = await appQueryClient.query(userRecordQueryOptions('alice', 1))
  const afterUpdate = await appQueryClient.query(userRecordQueryOptions('alice', 2))
  removeUserRecordQuery(appQueryClient, 'alice')

  // Then: 変更世代ごとに取得し、破棄後はどちらの世代もキャッシュに残らない。
  assert.equal(fetchCount, 2)
  assert.equal(beforeUpdate.meta.updated_at, 'updated-1')
  assert.equal(afterUpdate.meta.updated_at, 'updated-2')
  assert.equal(
    appQueryClient.getQueryCache().findAll({ queryKey: userQueryKeys.recordRoot('alice') }).length,
    0
  )
})

test('全楽曲レコードは楽曲マスタの変更世代を確認するまで取得しない', async () => {
  // Given: 変更世代を確認中、確認失敗、確認済みの各状態。
  const { userRecordQueryOptions } = await loadUsersApi()

  // When: それぞれの状態でquery optionsを作る。
  const resolving = userRecordQueryOptions('alice', undefined)
  const failed = userRecordQueryOptions('alice', null)
  const resolved = userRecordQueryOptions('alice', 3)

  // Then: 確認中だけ取得せず、確認失敗時もレコードは取得する。
  assert.equal(resolving.enabled, false)
  assert.equal(failed.enabled, true)
  assert.deepEqual(failed.queryKey, ['users', 'alice', 'record', null])
  assert.deepEqual(resolved.queryKey, ['users', 'alice', 'record', 3])
})

test('fetchUserRecordQueryは楽曲マスタの変更世代をキーに含めて取得する', async (t) => {
  // Given: 楽曲マスタの変更世代5を返すAPIと、本人以外として扱うレコードAPI。
  clearAuthenticatedUser()
  t.after(resetAuthSession)
  installFetchRecorder((input) => {
    if (String(input).endsWith('/internal/songs/updated-at')) {
      return Response.json({ updated_at: null, revision: 5 })
    }
    return Response.json({ meta: { updated_at: 'updated' }, standard: [] })
  })
  const { fetchUserRecordQuery, userQueryKeys } = await loadUsersApi()

  // When: 共通QueryClient経由でレコードを取得する。
  const record = await fetchUserRecordQuery('alice')

  // Then: 取得時の変更世代を含むキーにレコードが保存される。
  assert.equal(appQueryClient.getQueryData(userQueryKeys.record('alice', 5)), record)
})

test('プロフィールコメントqueryは enabled が false のとき取得しない設定になること', async () => {
  // Given: コメント機能を無効にした query options。
  const { userCommentQueryOptions, userQueryKeys } = await loadUsersApi()

  // When: 対象ユーザーのコメント query を作る。
  const options = userCommentQueryOptions('alice', false)

  // Then: 取得は無効で、キャッシュキーはユーザーのコメントを指す。
  assert.equal(options.enabled, false)
  assert.deepEqual(options.queryKey, userQueryKeys.comment('alice'))
})

test('プロフィールコメントqueryは enabled が true のとき取得する設定になること', async () => {
  // Given: コメント機能を有効にした query options。
  const { userCommentQueryOptions } = await loadUsersApi()

  // When: 対象ユーザーのコメント query を作る。
  const options = userCommentQueryOptions('alice', true)

  // Then: 取得は有効。
  assert.equal(options.enabled, true)
})

test('fetchUserUpdatedAtはオフライン時も一時停止せず、通信失敗を呼び出し元へ返すこと', async (t) => {
  // Given: ブラウザーがオフラインで、通信が失敗する。
  onlineManager.setOnline(false)
  t.after(() => onlineManager.setOnline(true))
  installFetchRecorder(() => {
    throw new Error('network error')
  })
  const { fetchUserUpdatedAt } = await loadUsersApi()

  // When & Then: 再接続を待たずに通信失敗としてrejectされる。
  await assert.rejects(() => fetchUserUpdatedAt('alice'), /network error/)
})

test('本人のお気に入りを画面間で共有し、閲覧者を分離して変更後に再取得する', async () => {
  // Given: 楽曲詳細画面で本人のお気に入りを取得済み。
  let items = [{ id: 'first-song' }]
  const requests = installFetchRecorder(() => Response.json({ items }))
  const {
    fetchOwnFavoriteSongsQuery,
    invalidateOwnFavoriteSongsQuery,
    userFavoriteSongsQueryOptions,
  } = await loadUsersApi()
  await fetchOwnFavoriteSongsQuery('alice')

  // When: 同じ本人でランダム選曲を開き、別画面でお気に入りを変更する。
  const selectorOptions = userFavoriteSongsQueryOptions('alice', 'alice')
  assert.deepEqual(await appQueryClient.query(selectorOptions), { items })
  assert.equal(requests.length, 1)
  assert.equal(
    appQueryClient.getQueryData(userFavoriteSongsQueryOptions('alice', 'bob').queryKey),
    undefined
  )
  items = [{ id: 'second-song' }]
  await invalidateOwnFavoriteSongsQuery('alice')

  // Then: 共有キャッシュが更新され、新しいお気に入りが選曲画面にも反映される。
  assert.deepEqual(await appQueryClient.query(selectorOptions), { items })
  assert.equal(requests.length, 2)
})
