import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { appQueryClient } from '../lib/queryClient'
import { clearAuthenticatedUser, setAuthenticatedUser } from '../stores/authSession'
import { installFetchRecorder, loadTestModule } from '../test/setupTestEnvironment'

const user = {
  username: 'alice',
  account_type: 'PLAYER',
  is_private: false,
  last_score_update: null,
} as const

/**
 * 本人の目標を取得できる認証状態と、テスト終了時のクリーンアップを設定する。
 * @param t - テストのコンテキスト。
 * @returns 目標のqueryモジュール。
 */
const loadGoalsQueries = (t: TestContext) => {
  setAuthenticatedUser(user)
  t.after(() => {
    appQueryClient.clear()
    clearAuthenticatedUser()
  })
  return loadTestModule(() => import('./goals.ts'), { authenticate: true })
}

test('本人の目標一覧を画面間で共有し、更新後は再取得する', async (t) => {
  // Given: 目標一覧が取得済み。
  let goals = [{ id: 1 }]
  const requests = installFetchRecorder(() => Response.json({ goals }))
  const { fetchOwnGoalsQuery, invalidateOwnGoalsQuery, ownGoalsQueryOptions } =
    await loadGoalsQueries(t)
  await fetchOwnGoalsQuery('alice')

  // When: ランダム選曲で同じ本人の目標を参照し、その後に目標を更新する。
  assert.deepEqual(await appQueryClient.fetchQuery(ownGoalsQueryOptions('alice')), { goals })
  assert.equal(requests.length, 1)
  assert.equal(appQueryClient.getQueryData(ownGoalsQueryOptions('bob').queryKey), undefined)
  goals = [{ id: 2 }]
  await invalidateOwnGoalsQuery('alice')

  // Then: 次回の取得で更新後の目標を取得する。
  assert.deepEqual(await fetchOwnGoalsQuery('alice'), { goals })
  assert.equal(requests.length, 2)
})

test('取得中に本人の目標キャッシュを削除すると同じユーザーで再取得する', async (t) => {
  // Given: プレイヤーデータの削除などで、最初の目標取得中にキャッシュを破棄する。
  const { fetchOwnGoalsQuery, removeOwnGoalsQuery } = await loadGoalsQueries(t)
  const goals = [{ id: 2 }]
  const requests = installFetchRecorder(() => {
    if (requests.length === 1) {
      removeOwnGoalsQuery(appQueryClient, user.username)
      return Response.json({ goals: [{ id: 1 }] })
    }
    return Response.json({ goals })
  })

  // When: 本人の目標を取得する。
  const result = await fetchOwnGoalsQuery(user.username)

  // Then: 旧応答を使わず、再取得した目標を返す。
  assert.deepEqual(result, { goals })
  assert.equal(requests.length, 2)
})

test('アカウント切り替えで目標キャッシュを削除すると旧ユーザーの目標を再取得しない', async (t) => {
  // Given: 最初の目標取得中にアカウントが切り替わり、旧ユーザーのキャッシュを破棄する。
  const { fetchOwnGoalsQuery, goalQueryKeys, removeOwnGoalsQuery } = await loadGoalsQueries(t)
  const requests = installFetchRecorder(() => {
    if (requests.length === 1) {
      setAuthenticatedUser({ ...user, username: 'bob' })
      removeOwnGoalsQuery(appQueryClient, user.username)
    }
    return Response.json({ goals: [{ id: 1 }] })
  })

  // When: 旧アカウントの目標を取得する。
  const result = fetchOwnGoalsQuery(user.username)

  // Then: 新アカウントのAPIを呼ばず、旧ユーザーのキーに目標を保存しない。
  await assert.rejects(result, { name: 'AbortError' })
  assert.equal(requests.length, 1)
  assert.equal(appQueryClient.getQueryData(goalQueryKeys.own(user.username)), undefined)
})
