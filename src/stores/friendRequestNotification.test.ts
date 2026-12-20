import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import test, { afterEach } from 'node:test'
import { db } from '../lib/db/cacheDB.ts'
import { createAppQueryClient } from '../lib/queryClient.ts'
import { installFetchRecorder, loadTestModule } from '../test/setupTestEnvironment.ts'

afterEach(async () => {
  await db.friendRequestNotificationStates.clear()
})

/**
 * フレンド申請通知 store を、認証済みの API 呼び出しができるテスト環境で読み込む。
 *
 * @returns store モジュール。
 */
const loadFriendRequestNotificationStore = () =>
  loadTestModule((cacheKey) => import(`./friendRequestNotification.ts?cache=${cacheKey}`), {
    authenticate: true,
  })

test('isFriendRequestNotificationStale: 前回取得から10分未満なら再取得不要になること', async () => {
  // Given: 現在時刻の9分59秒前に取得済み。
  const { isFriendRequestNotificationStale } = await loadFriendRequestNotificationStore()
  const now = Date.parse('2026-07-09T10:10:00.000Z')
  const fetchedAt = '2026-07-09T10:00:01.000Z'

  // When: 再取得期限切れか判定する。
  const stale = isFriendRequestNotificationStale(fetchedAt, now)

  // Then: 10分未満のため再取得不要。
  assert.equal(stale, false)
})

test('isFriendRequestNotificationStale: 前回取得から10分以上なら再取得対象になること', async () => {
  // Given: 現在時刻の10分前に取得済み。
  const { isFriendRequestNotificationStale } = await loadFriendRequestNotificationStore()
  const now = Date.parse('2026-07-09T10:10:00.000Z')
  const fetchedAt = '2026-07-09T10:00:00.000Z'

  // When: 再取得期限切れか判定する。
  const stale = isFriendRequestNotificationStale(fetchedAt, now)

  // Then: 10分以上経過しているため再取得対象。
  assert.equal(stale, true)
})

test('isFriendRequestNotificationStale: 取得時刻がない場合は再取得対象になること', async () => {
  // Given: 取得時刻が未保存。
  const { isFriendRequestNotificationStale } = await loadFriendRequestNotificationStore()

  // When: 再取得期限切れか判定する。
  const stale = isFriendRequestNotificationStale(null)

  // Then: 未取得として再取得対象。
  assert.equal(stale, true)
})

test('syncFriendRequestNotificationFromReceivedCount: 現在の通知対象ユーザーだけ同期すること', async () => {
  // Given: 現在の通知対象ユーザーが alice に設定されている。
  const {
    friendRequestNotification,
    setActiveFriendRequestNotificationUser,
    syncFriendRequestNotificationFromReceivedCount,
  } = await loadFriendRequestNotificationStore()
  setActiveFriendRequestNotificationUser('alice')
  const dataUpdatedAt = Date.parse('2026-07-09T10:00:00.000Z')

  // When: alice の受信申請件数を同期する。
  await syncFriendRequestNotificationFromReceivedCount('alice', 1, dataUpdatedAt)

  // Then: メモリと IndexedDB の通知状態が alice の内容で更新される。
  const cached = await db.friendRequestNotificationStates.get('friendRequestNotification:alice')
  assert.equal(friendRequestNotification.username, 'alice')
  assert.equal(friendRequestNotification.hasPendingReceivedRequest, true)
  assert.equal(friendRequestNotification.fetchedAt, '2026-07-09T10:00:00.000Z')
  assert.equal(cached?.hasPendingReceivedRequest, true)
  assert.equal(cached?.fetchedAt, '2026-07-09T10:00:00.000Z')
})

test('syncFriendRequestNotificationFromReceivedCount: 現在の通知対象でないユーザーは同期しないこと', async () => {
  // Given: 現在の通知対象ユーザーが bob に設定されている。
  const {
    friendRequestNotification,
    setActiveFriendRequestNotificationUser,
    syncFriendRequestNotificationFromReceivedCount,
  } = await loadFriendRequestNotificationStore()
  setActiveFriendRequestNotificationUser('bob')

  // When: alice の受信申請件数同期が遅れて到着する。
  await syncFriendRequestNotificationFromReceivedCount(
    'alice',
    1,
    Date.parse('2026-07-09T10:00:00.000Z')
  )

  // Then: alice の状態はメモリにも IndexedDB にも反映されない。
  const cached = await db.friendRequestNotificationStates.get('friendRequestNotification:alice')
  assert.equal(friendRequestNotification.username, null)
  assert.equal(friendRequestNotification.hasPendingReceivedRequest, false)
  assert.equal(cached, undefined)
})

test('refreshFriendRequestNotificationIfStale: 別ユーザーの状態が残っていても現ユーザーの保存済み状態に読み替えること', async () => {
  // Given: alice の取得済み状態を保存した後に bob の状態がメモリに残っている。
  const {
    friendRequestNotification,
    refreshFriendRequestNotificationIfStale,
    setActiveFriendRequestNotificationUser,
    syncFriendRequestNotificationFromReceivedCount,
  } = await loadFriendRequestNotificationStore()
  setActiveFriendRequestNotificationUser('alice')
  await syncFriendRequestNotificationFromReceivedCount(
    'alice',
    1,
    Date.parse('2099-01-01T00:00:00.000Z')
  )
  setActiveFriendRequestNotificationUser('bob')
  await syncFriendRequestNotificationFromReceivedCount(
    'bob',
    0,
    Date.parse('2026-07-09T09:00:00.000Z')
  )
  setActiveFriendRequestNotificationUser('alice')

  // When: alice で期限切れ確認を行う。
  await refreshFriendRequestNotificationIfStale({} as never, 'alice')

  // Then: 保存済みの alice の状態に読み替えられる。
  assert.equal(friendRequestNotification.username, 'alice')
  assert.equal(friendRequestNotification.hasPendingReceivedRequest, true)
  assert.equal(friendRequestNotification.fetchedAt, '2099-01-01T00:00:00.000Z')
})

test('refreshFriendRequestNotificationIfStale: 前回取得が古い場合は受信申請queryが新しくても再取得し、キャッシュと通知を更新すること', async (t) => {
  // Given: alice の通知は前回取得が古く、受信申請queryには取得直後の0件がキャッシュされている。
  const {
    friendRequestNotification,
    refreshFriendRequestNotificationIfStale,
    setActiveFriendRequestNotificationUser,
    syncFriendRequestNotificationFromReceivedCount,
  } = await loadFriendRequestNotificationStore()
  const { receivedFriendRequestsQueryOptions } = await import('../queries/friends.ts')
  const receivedRequests = [{ username: 'bob' }]
  const calls = installFetchRecorder(() => Response.json({ items: receivedRequests }))
  const queryClient = createAppQueryClient()
  t.after(() => queryClient.clear())
  const { queryKey } = receivedFriendRequestsQueryOptions('alice')
  queryClient.setQueryData(queryKey, [])
  setActiveFriendRequestNotificationUser('alice')
  await syncFriendRequestNotificationFromReceivedCount(
    'alice',
    0,
    Date.parse('2026-07-09T09:00:00.000Z')
  )

  // When: alice で期限切れ確認を行う。
  await refreshFriendRequestNotificationIfStale(queryClient, 'alice')

  // Then: キャッシュの鮮度に関係なく1回取得し、受信申請queryと通知の両方へ反映される。
  assert.equal(calls.length, 1)
  assert.equal(String(calls[0]?.input), 'http://localhost:3000/internal/friends/requests/received')
  assert.deepEqual(queryClient.getQueryData(queryKey), receivedRequests)
  const dataUpdatedAt = queryClient.getQueryState(queryKey)?.dataUpdatedAt ?? 0
  const fetchedAt = new Date(dataUpdatedAt).toISOString()
  assert.equal(friendRequestNotification.username, 'alice')
  assert.equal(friendRequestNotification.hasPendingReceivedRequest, true)
  assert.equal(friendRequestNotification.fetchedAt, fetchedAt)
  const cached = await db.friendRequestNotificationStates.get('friendRequestNotification:alice')
  assert.equal(cached?.hasPendingReceivedRequest, true)
  assert.equal(cached?.fetchedAt, fetchedAt)
})

test('refreshFriendRequestNotificationIfStale: 受信申請の再取得に失敗した場合は通知とキャッシュを変えずにエラーを返すこと', async (t) => {
  // Given: alice の通知は前回取得が古く、受信申請APIは失敗する。
  const {
    friendRequestNotification,
    refreshFriendRequestNotificationIfStale,
    setActiveFriendRequestNotificationUser,
    syncFriendRequestNotificationFromReceivedCount,
  } = await loadFriendRequestNotificationStore()
  const { receivedFriendRequestsQueryOptions } = await import('../queries/friends.ts')
  installFetchRecorder(() =>
    Response.json({ error: { status: 404, code: 'not_found' } }, { status: 404 })
  )
  const queryClient = createAppQueryClient()
  t.after(() => queryClient.clear())
  const { queryKey } = receivedFriendRequestsQueryOptions('alice')
  queryClient.setQueryData(queryKey, [])
  setActiveFriendRequestNotificationUser('alice')
  await syncFriendRequestNotificationFromReceivedCount(
    'alice',
    0,
    Date.parse('2026-07-09T09:00:00.000Z')
  )

  // When: alice で期限切れ確認を行う。
  const refreshing = refreshFriendRequestNotificationIfStale(queryClient, 'alice')

  // Then: 呼び出し元へ失敗が返り、直前のキャッシュと通知状態は変わらない。
  await assert.rejects(refreshing, { status: 404 })
  assert.deepEqual(queryClient.getQueryData(queryKey), [])
  assert.equal(friendRequestNotification.hasPendingReceivedRequest, false)
  assert.equal(friendRequestNotification.fetchedAt, '2026-07-09T09:00:00.000Z')
  const cached = await db.friendRequestNotificationStates.get('friendRequestNotification:alice')
  assert.equal(cached?.hasPendingReceivedRequest, false)
  assert.equal(cached?.fetchedAt, '2026-07-09T09:00:00.000Z')
})

test('syncFriendRequestNotificationFromReceivedCount: 受信申請が0件なら未処理なしとして同期すること', async () => {
  // Given: 現在の通知対象ユーザーが alice に設定されている。
  const {
    friendRequestNotification,
    setActiveFriendRequestNotificationUser,
    syncFriendRequestNotificationFromReceivedCount,
  } = await loadFriendRequestNotificationStore()
  setActiveFriendRequestNotificationUser('alice')

  // When: 受信申請0件を同期する。
  await syncFriendRequestNotificationFromReceivedCount(
    'alice',
    0,
    Date.parse('2026-07-09T10:00:00.000Z')
  )

  // Then: 未処理なしとしてメモリと IndexedDB に保存される。
  const cached = await db.friendRequestNotificationStates.get('friendRequestNotification:alice')
  assert.equal(friendRequestNotification.username, 'alice')
  assert.equal(friendRequestNotification.hasPendingReceivedRequest, false)
  assert.equal(friendRequestNotification.fetchedAt, '2026-07-09T10:00:00.000Z')
  assert.equal(cached?.hasPendingReceivedRequest, false)
  assert.equal(cached?.fetchedAt, '2026-07-09T10:00:00.000Z')
})

test('syncFriendRequestNotificationFromReceivedCount: 前回と別ユーザーでも現ユーザーの件数を上書き保存すること', async () => {
  // Given: メモリには bob の状態が残り、通知対象は alice に切り替わっている。
  const {
    friendRequestNotification,
    setActiveFriendRequestNotificationUser,
    syncFriendRequestNotificationFromReceivedCount,
  } = await loadFriendRequestNotificationStore()
  setActiveFriendRequestNotificationUser('bob')
  await syncFriendRequestNotificationFromReceivedCount(
    'bob',
    1,
    Date.parse('2026-07-09T10:00:00.000Z')
  )
  setActiveFriendRequestNotificationUser('alice')

  // When: alice の受信申請1件を同じ取得時刻で同期する。
  await syncFriendRequestNotificationFromReceivedCount(
    'alice',
    1,
    Date.parse('2026-07-09T10:00:00.000Z')
  )

  // Then: メモリと IndexedDB が alice の内容で上書きされる。
  const cached = await db.friendRequestNotificationStates.get('friendRequestNotification:alice')
  assert.equal(friendRequestNotification.username, 'alice')
  assert.equal(friendRequestNotification.hasPendingReceivedRequest, true)
  assert.equal(friendRequestNotification.fetchedAt, '2026-07-09T10:00:00.000Z')
  assert.equal(cached?.hasPendingReceivedRequest, true)
  assert.equal(cached?.fetchedAt, '2026-07-09T10:00:00.000Z')
})

test('syncFriendRequestNotificationFromReceivedCount: 未処理の有無が変わったら同じ取得時刻でも上書き保存すること', async () => {
  // Given: alice の未処理なしが同じ取得時刻で保存されている。
  const {
    friendRequestNotification,
    setActiveFriendRequestNotificationUser,
    syncFriendRequestNotificationFromReceivedCount,
  } = await loadFriendRequestNotificationStore()
  setActiveFriendRequestNotificationUser('alice')
  await syncFriendRequestNotificationFromReceivedCount(
    'alice',
    0,
    Date.parse('2026-07-09T10:00:00.000Z')
  )

  // When: alice の受信申請1件を同じ取得時刻で同期する。
  await syncFriendRequestNotificationFromReceivedCount(
    'alice',
    1,
    Date.parse('2026-07-09T10:00:00.000Z')
  )

  // Then: 未処理ありに上書きされる。
  const cached = await db.friendRequestNotificationStates.get('friendRequestNotification:alice')
  assert.equal(friendRequestNotification.username, 'alice')
  assert.equal(friendRequestNotification.hasPendingReceivedRequest, true)
  assert.equal(friendRequestNotification.fetchedAt, '2026-07-09T10:00:00.000Z')
  assert.equal(cached?.hasPendingReceivedRequest, true)
  assert.equal(cached?.fetchedAt, '2026-07-09T10:00:00.000Z')
})

test('syncFriendRequestNotificationFromReceivedCount: 取得時刻が変わったら同じ件数でも上書き保存すること', async () => {
  // Given: alice の受信申請1件が古い取得時刻で保存されている。
  const {
    friendRequestNotification,
    setActiveFriendRequestNotificationUser,
    syncFriendRequestNotificationFromReceivedCount,
  } = await loadFriendRequestNotificationStore()
  setActiveFriendRequestNotificationUser('alice')
  await syncFriendRequestNotificationFromReceivedCount(
    'alice',
    1,
    Date.parse('2026-07-09T09:00:00.000Z')
  )

  // When: 同じ1件を新しい取得時刻で同期する。
  await syncFriendRequestNotificationFromReceivedCount(
    'alice',
    1,
    Date.parse('2026-07-09T10:00:00.000Z')
  )

  // Then: 新しい取得時刻に上書きされる。
  const cached = await db.friendRequestNotificationStates.get('friendRequestNotification:alice')
  assert.equal(friendRequestNotification.username, 'alice')
  assert.equal(friendRequestNotification.hasPendingReceivedRequest, true)
  assert.equal(friendRequestNotification.fetchedAt, '2026-07-09T10:00:00.000Z')
  assert.equal(cached?.hasPendingReceivedRequest, true)
  assert.equal(cached?.fetchedAt, '2026-07-09T10:00:00.000Z')
})
