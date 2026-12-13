import assert from 'node:assert/strict'
import test from 'node:test'
import { installFetchRecorder, loadTestModule } from '../test/setupTestEnvironment'
import type { PlayerLatestUpdateResult } from '../types/api'

/**
 * モジュール内定数をテストごとに再評価して登録API関数群を読み込む。
 * @returns 登録APIモジュール。
 */
const loadRegisterDataApi = () =>
  loadTestModule((cacheKey) => import(`./register-data.ts?cache=${cacheKey}`), {
    authenticate: true,
  })

test('更新履歴APIは認証付きで複数世代を取得する', async () => {
  // Given: 新しい順の保存済み更新結果。
  const calls = installFetchRecorder(() =>
    Response.json([
      { schema_version: 4, imported_at: '2026-09-25T00:00:00Z' },
      { schema_version: 3, imported_at: '2026-09-24T00:00:00Z' },
      { schema_version: 1, imported_at: '2026-09-23T00:00:00Z' },
    ])
  )

  // When: 更新履歴を取得する。
  const { fetchRecentPlayerDataUpdates } = await loadRegisterDataApi()
  const results = await fetchRecentPlayerDataUpdates()

  // Then: 本人用APIから順序を保った結果を返す。
  assert.equal(String(calls[0]?.input), 'http://localhost:3000/internal/me/player-data/updates')
  assert.equal(new Headers(calls[0]?.init?.headers).get('Authorization'), 'Bearer test-token')
  assert.deepEqual(
    results.map((result: PlayerLatestUpdateResult) => result.schema_version),
    [4, 3, 1]
  )
})

test('更新履歴APIは未対応の保存形式を拒否する', async () => {
  // Given: 未対応の形式を含む履歴。
  installFetchRecorder(() => Response.json([{ schema_version: 5 }]))

  // When: 更新履歴を取得する。
  const { fetchRecentPlayerDataUpdates } = await loadRegisterDataApi()

  // Then: 画面に渡す前にエラーを返す。
  await assert.rejects(fetchRecentPlayerDataUpdates, /保存済み更新結果の形式に対応していません。/)
})

test('登録データ送信はjson形式でクエリとJSONヘッダーを付ける', async () => {
  // Given: JSON形式の登録データとAPI呼び出し記録。
  const calls = installFetchRecorder(() => new Response(null, { status: 200 }))

  // When: JSON形式で登録データを送信する。
  const { postRegisterData } = await loadRegisterDataApi()
  await postRegisterData({ data: '{"records":[]}', format: 'json' })

  // Then: json用クエリとJSONヘッダーで送信する。
  assert.equal(
    String(calls[0]?.input),
    'http://localhost:3000/internal/me/register-data?format=json'
  )
  assert.equal(new Headers(calls[0]?.init?.headers).get('Content-Type'), 'application/json')
  assert.equal(calls[0]?.init?.body, '{"records":[]}')
})

test('登録データ送信はtext形式でクエリなしとテキストヘッダーを使う', async () => {
  // Given: テキスト形式の登録データとAPI呼び出し記録。
  const calls = installFetchRecorder(() => new Response(null, { status: 200 }))

  // When: テキスト形式で登録データを送信する。
  const { postRegisterData } = await loadRegisterDataApi()
  await postRegisterData({ data: 'raw-data', format: 'text' })

  // Then: クエリなしでテキストヘッダーを使って送信する。
  assert.equal(String(calls[0]?.input), 'http://localhost:3000/internal/me/register-data')
  assert.equal(new Headers(calls[0]?.init?.headers).get('Content-Type'), 'text/plain')
  assert.equal(calls[0]?.init?.body, 'raw-data')
})

for (const { name, confirmed, expectedBody } of [
  {
    name: '未確認では確認済みを送らない',
    confirmed: false,
    expectedBody: { uploadToken: '11111111-1111-4111-8111-111111111111' },
  },
  {
    name: '本人確認後は確認済みとして送る',
    confirmed: true,
    expectedBody: { uploadToken: '11111111-1111-4111-8111-111111111111', confirmed: true },
  },
]) {
  test(`確定APIは${name}`, async () => {
    // Given: 確定が成功するAPI。
    const calls = installFetchRecorder(() => Response.json({ player_id: 1 }))

    // When: アップロードトークンを確定する。
    const { postPlayerDataCommit } = await loadRegisterDataApi()
    await postPlayerDataCommit('11111111-1111-4111-8111-111111111111', confirmed)

    // Then: 確認の有無に応じた本文を認証付きで送る。
    assert.equal(String(calls[0]?.input), 'http://localhost:3000/internal/player-data/commit')
    assert.equal(new Headers(calls[0]?.init?.headers).get('Authorization'), 'Bearer test-token')
    assert.deepEqual(JSON.parse(String(calls[0]?.init?.body)), expectedBody)
  })
}

test('確定APIは本人確認の要求を公式プロフィール付きのエラーにする', async () => {
  // Given: 公式プロフィールを添えて本人確認を求めるAPI。
  const profile = {
    name: 'PLAYER',
    level: 120,
    rating: 17.25,
    overpower_value: 1234.56,
    overpower_percent: 12.34,
    class_emblem: '5',
    class_emblem_base: null,
    possession: 'rainbow',
    team_name: null,
    honors: [],
    last_played: null,
  }
  installFetchRecorder(() =>
    Response.json(
      { error: { status: 409, code: 'confirmation_required' }, profile },
      { status: 409 }
    )
  )

  // When: 未確認で確定する。
  const { postPlayerDataCommit, PlayerDataCommitConfirmationRequiredError } =
    await loadRegisterDataApi()

  // Then: 確認画面に渡せる公式プロフィールを持つエラーになる。
  await assert.rejects(
    postPlayerDataCommit('11111111-1111-4111-8111-111111111111'),
    (error: unknown) => {
      assert.ok(error instanceof PlayerDataCommitConfirmationRequiredError)
      assert.deepEqual((error as { profile?: unknown }).profile, profile)
      return true
    }
  )
})

test('確定APIは処理中の競合を本人確認の要求として扱わない', async () => {
  // Given: 同じトークンの確定処理が実行中のAPI。
  installFetchRecorder(() =>
    Response.json({ error: { status: 409, code: 'conflict' } }, { status: 409 })
  )

  // When: 確定する。
  const { postPlayerDataCommit, PlayerDataCommitConfirmationRequiredError } =
    await loadRegisterDataApi()

  // Then: 通常のAPIエラーのまま返す。
  await assert.rejects(
    postPlayerDataCommit('11111111-1111-4111-8111-111111111111'),
    (error: Error & { status?: number; code?: string }) => {
      assert.equal(error instanceof PlayerDataCommitConfirmationRequiredError, false)
      assert.equal(error.status, 409)
      assert.equal(error.code, 'conflict')
      return true
    }
  )
})
