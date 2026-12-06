import assert from 'node:assert/strict'
import test from 'node:test'
import { clearAuthenticatedUser, setAuthenticatedUser } from '../../stores/authSession'
import { installFetchRecorder, loadTestModule } from '../../test/setupTestEnvironment'

const user = {
  username: 'test-user',
  account_type: 'PLAYER',
  is_private: false,
  last_score_update: null,
} as const

/**
 * 認証済みの目標一覧データ取得処理を読み込む。
 * @returns テスト対象のデータ取得モジュール。
 */
const loadFetchGoalsListData = () => {
  setAuthenticatedUser(user)
  return loadTestModule((cacheKey) => import(`./fetchGoalsListData.ts?cache=${cacheKey}`), {
    authenticate: true,
  })
}

/**
 * 目標一覧が利用するAPIの応答と呼び出し履歴を用意する。
 * @param hasPlayer - プレイヤー登録の有無。
 * @param lockedSongsStatus - 未解禁曲一覧APIのHTTPステータス。
 * @param onGoalGroupsRequest - 目標グループAPIが呼ばれた時に実行する処理。
 * @returns 記録されたfetch呼び出し。
 */
const installGoalsFetch = (
  hasPlayer: boolean,
  lockedSongsStatus = 200,
  onGoalGroupsRequest: () => void = () => undefined
) =>
  installFetchRecorder((input) => {
    const path = new URL(String(input)).pathname
    switch (path) {
      case '/internal/me':
        return Response.json({ username: 'test-user' })
      case '/internal/users/test-user/profile':
        return Response.json({ player: hasPlayer ? { name: 'PLAYER' } : null })
      case '/internal/me/goals':
        return Response.json({ goals: [] })
      case '/internal/me/goal-groups':
        onGoalGroupsRequest()
        return Response.json({ groups: [] })
      case '/internal/songs':
        return Response.json({ songs: [] })
      case '/internal/master':
        return Response.json({})
      case '/internal/master/versions':
        return Response.json({ versions: [] })
      case '/internal/songs/updated-at':
        return Response.json({ updated_at: null, revision: 0 })
      case '/internal/users/test-user/updated-at':
        return Response.json({ updated_at: null })
      case '/internal/users/test-user/record':
        return Response.json({ standard: [{ id: 123 }] })
      case '/internal/users/test-user/locked-songs':
        return Response.json(
          lockedSongsStatus === 200
            ? { items: [{ id: 'locked-song', is_ultima: false }] }
            : { code: 'player_not_linked', message: 'プレイヤーが連携されていません。' },
          { status: lockedSongsStatus }
        )
      default:
        throw new Error(`Unexpected request: ${path}`)
    }
  })

test('プレイヤー未登録では依存APIを呼ばず登録案内用の状態を返す', async () => {
  // Given
  const calls = installGoalsFetch(false, 404)
  const { fetchGoalsListData } = await loadFetchGoalsListData()

  // When
  const data = await fetchGoalsListData(() => assert.fail('認証エラーではない'))

  // Then
  assert.equal(data.noPlayerData, true)
  assert.deepEqual(data.records, [])
  assert.deepEqual(data.lockedSongs, [])
  assert.equal(
    calls.some((call) => /\/(record|locked-songs)$/.test(String(call.input))),
    false
  )
})

test('プレイヤー登録済みではレコードと未解禁曲設定を取得する', async () => {
  // Given
  installGoalsFetch(true)
  const { fetchGoalsListData } = await loadFetchGoalsListData()

  // When
  const data = await fetchGoalsListData(() => assert.fail('認証エラーではない'))

  // Then
  assert.equal(data.noPlayerData, false)
  assert.deepEqual(data.records, [{ id: 123 }])
  assert.deepEqual(data.lockedSongs, [{ id: 'locked-song', is_ultima: false }])
})

test('プレイヤー登録済みの未解禁曲取得エラーは未登録として扱わない', async () => {
  // Given
  installGoalsFetch(true, 500)
  const { fetchGoalsListData } = await loadFetchGoalsListData()

  // When / Then
  await assert.rejects(
    fetchGoalsListData(() => assert.fail('認証エラーではない')),
    {
      status: 500,
    }
  )
})

test('認証切れでは認証エラー処理を実行して例外を投げる', async () => {
  // Given
  let unauthorizedCalls = 0
  installFetchRecorder((input) => {
    const path = new URL(String(input)).pathname
    if (path === '/internal/me') {
      return Response.json(
        { error: { code: 'unauthorized', message: '認証切れ' } },
        { status: 401 }
      )
    }
    throw new Error(`Unexpected request: ${path}`)
  })
  const { fetchGoalsListData } = await loadFetchGoalsListData()

  // When
  await assert.rejects(
    fetchGoalsListData(() => {
      unauthorizedCalls += 1
    }),
    { status: 401 }
  )

  // Then
  assert.equal(unauthorizedCalls, 1)
})

test('プロフィールの応答処理中にアカウントが変わると本人の目標を取得しない', async (t) => {
  // Given: 旧アカウントのプロフィールを取得している。
  t.after(clearAuthenticatedUser)
  const calls = installFetchRecorder((input) => {
    const path = new URL(String(input)).pathname
    if (path === '/internal/me') return Response.json(user)
    if (path === '/internal/users/test-user/profile') {
      const profile = { player: null }
      // fetchWithAuth が応答を返した後、本文を読むタイミングで切り替える。
      return Object.assign(Response.json(profile), {
        json: async () => {
          setAuthenticatedUser({ ...user, username: 'another-user' })
          return profile
        },
      })
    }
    throw new Error(`Unexpected request: ${path}`)
  })
  const { fetchGoalsListData } = await loadFetchGoalsListData()

  // When: プロフィールの本文を読む途中でアカウントが変わる。
  await assert.rejects(
    fetchGoalsListData(() => assert.fail('認証切れではない')),
    {
      name: 'AbortError',
    }
  )

  // Then: 旧アカウントの目標一覧用のリクエストは発行しない。
  assert.equal(calls.length, 2)
})

test('並列取得中にアカウントが変わると旧アカウントの目標一覧を返さない', async (t) => {
  // Given: 目標グループの取得中にアカウントが切り替わる。
  t.after(clearAuthenticatedUser)
  installGoalsFetch(true, 200, () => setAuthenticatedUser({ ...user, username: 'another-user' }))
  const { fetchGoalsListData } = await loadFetchGoalsListData()

  // When / Then: 旧アカウントのデータを返さずに中断する。
  await assert.rejects(
    fetchGoalsListData(() => assert.fail('認証切れではない')),
    {
      name: 'AbortError',
    }
  )
})
