import assert from 'node:assert/strict'
import test from 'node:test'
import { installFetchRecorder, loadTestModule } from '../test/setupTestEnvironment'

/**
 * モジュール内定数をテストごとに再評価して設定API関数群を読み込む。
 * @returns 設定APIモジュール。
 */
const loadSettingsApi = () =>
  loadTestModule((cacheKey) => import(`./settings.ts?cache=${cacheKey}`), { authenticate: true })

test('APIトークン一覧は認証付きGETでtokensレスポンスを返す', async () => {
  // Given: APIトークン一覧の呼び出し記録。
  const calls = installFetchRecorder(() => Response.json({ tokens: [] }))

  // When: APIトークン一覧を取得する。
  const { fetchApiTokens } = await loadSettingsApi()
  const result = await fetchApiTokens()

  // Then: 空の一覧もレスポンスとして返し、最新仕様の一覧エンドポイントを認証付きで呼び出す。
  assert.deepEqual(result, { tokens: [] })
  assert.equal(String(calls[0]?.input), 'http://localhost:3000/internal/auth/api-tokens')
  assert.equal(calls[0]?.init?.method, 'GET')
  assert.equal(new Headers(calls[0]?.init?.headers).get('Authorization'), 'Bearer test-token')
})

test('APIトークン一覧は非空のtokensレスポンスを返す', async () => {
  // Given: 発行済みトークンを含む一覧レスポンス。
  installFetchRecorder(() =>
    Response.json({
      tokens: [
        {
          id: '3f9a1c0b7d2e4a51',
          name: 'CLI',
          permission: 'read',
          public_only: true,
          token_prefix: 'prefix',
          last_used_at: null,
          created_at: '2026-07-22T12:34:56+09:00',
        },
      ],
    })
  )

  // When: APIトークン一覧を取得する。
  const { fetchApiTokens } = await loadSettingsApi()
  const result = await fetchApiTokens()

  // Then: トークン管理情報を欠落させず返す。
  assert.deepEqual(result, {
    tokens: [
      {
        id: '3f9a1c0b7d2e4a51',
        name: 'CLI',
        permission: 'read',
        public_only: true,
        token_prefix: 'prefix',
        last_used_at: null,
        created_at: '2026-07-22T12:34:56+09:00',
      },
    ],
  })
})

test('APIトークン発行はname・permission・public_onlyをJSONでPOSTする', async () => {
  // Given: 発行結果とAPI呼び出し記録。
  const responseBody = {
    id: '3f9a1c0b7d2e4a51',
    name: 'Discord Bot',
    permission: 'read',
    public_only: true,
    token: 'plain-text-token',
    token_prefix: 'plain',
    last_used_at: null,
    created_at: '2026-07-22T12:34:56+09:00',
  }
  const calls = installFetchRecorder(() => Response.json(responseBody, { status: 201 }))

  // When: 名前付きAPIトークンを発行する。
  const { issueApiToken } = await loadSettingsApi()
  const result = await issueApiToken({
    name: 'Discord Bot',
    permission: 'read',
    public_only: true,
  })

  // Then: name・permission・public_onlyをJSONリクエストとして送信し、平文付きレスポンスを返す。
  assert.equal(result.token, 'plain-text-token')
  assert.equal(result.permission, 'read')
  assert.equal(calls[0]?.init?.method, 'POST')
  assert.equal(new Headers(calls[0]?.init?.headers).get('Content-Type'), 'application/json')
  assert.equal(
    calls[0]?.init?.body,
    JSON.stringify({ name: 'Discord Bot', permission: 'read', public_only: true })
  )
})

test('APIトークンの名称変更と削除はID指定エンドポイントを使う', async () => {
  // Given: 名称変更レスポンスとAPI呼び出し記録。
  const calls = installFetchRecorder((_input, init) =>
    init?.method === 'PATCH'
      ? Response.json({
          id: '3f9a1c0b7d2e4a51',
          name: 'CLI',
          permission: 'read_write',
          public_only: false,
          token_prefix: 'plain',
          last_used_at: null,
          created_at: '2026-07-22T12:34:56+09:00',
        })
      : new Response(null, { status: 204 })
  )

  // When: ID 3f9a1c0b7d2e4a51の名称変更と削除を行う。
  const { deleteApiToken, renameApiToken } = await loadSettingsApi()
  await renameApiToken('3f9a1c0b7d2e4a51', { name: 'CLI' })
  await deleteApiToken('3f9a1c0b7d2e4a51')

  // Then: PATCHとDELETEの双方でID指定パスを使用する。
  assert.deepEqual(
    calls.map((call) => ({
      url: String(call.input),
      method: call.init?.method,
      body: call.init?.body,
    })),
    [
      {
        url: 'http://localhost:3000/internal/auth/api-tokens/3f9a1c0b7d2e4a51',
        method: 'PATCH',
        body: JSON.stringify({ name: 'CLI' }),
      },
      {
        url: 'http://localhost:3000/internal/auth/api-tokens/3f9a1c0b7d2e4a51',
        method: 'DELETE',
        body: undefined,
      },
    ]
  )
})

test('データエクスポートはPOSTして添付ファイル名とBlobを返す', async () => {
  // Given: 署名付きJSONとContent-Dispositionヘッダー。
  const exportedJson = '{"signed":true}'
  const calls = installFetchRecorder(
    () =>
      new Response(exportedJson, {
        headers: {
          'Content-Type': 'application/json',
          'Content-Disposition': 'attachment; filename="chunisupport-transfer.json"',
        },
      })
  )

  // When: ユーザーデータをエクスポートする。
  const { exportUserDataTransfer } = await loadSettingsApi()
  const result = await exportUserDataTransfer()

  // Then: exportをPOSTし、API指定名とJSON Blobを返す。
  assert.equal(String(calls[0]?.input), 'http://localhost:3000/internal/me/data-transfer/export')
  assert.equal(calls[0]?.init?.method, 'POST')
  assert.equal(result.filename, 'chunisupport-transfer.json')
  assert.equal(await result.blob.text(), exportedJson)
})

test('chunirec日時補正のプレビューと確定はトークンとプレビューIDを送信する', async () => {
  // Given: 補正対象と確定結果を返すAPI呼び出し記録。
  const previewResponse = {
    initial_sync_at: '2026-01-02T03:04:05Z',
    preview_id: 'preview-1',
    changes: [
      {
        id: 'song-1',
        title: 'テスト曲',
        difficulty: "WORLD'S END",
        attribute: '分',
        score: 1_000_000,
        before: '2026-12-01T00:00:00Z',
        after: '2026-01-02T03:04:05Z',
      },
    ],
    histories: [
      {
        id: 'song-2',
        title: '履歴曲',
        difficulty: 'MASTER',
        score: 990_000,
        clear_lamp: 'CLEAR',
        combo_lamp: null,
        full_chain: null,
        updated_at: '2021-05-06T07:08:09Z',
      },
    ],
    unknown_date_count: 1,
  }
  const calls = installFetchRecorder((input) =>
    String(input).endsWith('/preview')
      ? Response.json(previewResponse)
      : Response.json({ updated: 1, inserted: 1 })
  )

  // When: プレビューを確認して同じ内容を確定する。
  const { applyChunirecDateCorrection, previewChunirecDateCorrection } = await loadSettingsApi()
  const preview = await previewChunirecDateCorrection('chunirec-token')
  const result = await applyChunirecDateCorrection('chunirec-token', preview.preview_id)

  // Then: APIのパスと本文を保ったまま結果を返す。
  assert.deepEqual(preview, previewResponse)
  assert.deepEqual(result, { updated: 1, inserted: 1 })
  assert.deepEqual(
    calls.map((call) => ({
      url: String(call.input),
      method: call.init?.method,
      body: call.init?.body,
    })),
    [
      {
        url: 'http://localhost:3000/internal/me/chunirec-date-correction/preview',
        method: 'POST',
        body: JSON.stringify({ token: 'chunirec-token' }),
      },
      {
        url: 'http://localhost:3000/internal/me/chunirec-date-correction/apply',
        method: 'POST',
        body: JSON.stringify({ token: 'chunirec-token', preview_id: 'preview-1' }),
      },
    ]
  )
})

test('データ移行の検証と確定は同じJSON BlobをPOSTする', async () => {
  // Given: 移行JSON Blobと検証・確定レスポンス。
  const file = new Blob(['{"signed":true}'], { type: 'application/json' })
  const validationResponse = {
    importable: true,
    player_name: 'テスト',
    counts: {
      records: 1,
      record_histories: 2,
      worldsend_records: 3,
      worldsend_record_histories: 4,
      metric_histories: 5,
      course_records: 6,
      honors: 7,
      favorite_songs: 8,
      locked_songs: 9,
      goal_groups: 10,
      goals: 11,
      record_filters: 12,
    },
    blockers: [],
    unresolved_references: [],
    unresolved_reference_count: 0,
  }
  const importResponse = {
    counts: validationResponse.counts,
  }
  const calls = installFetchRecorder((input) =>
    Response.json(String(input).endsWith('/validate') ? validationResponse : importResponse)
  )

  // When: 移行ファイルを検証してからインポートする。
  const { importUserDataTransfer, validateUserDataTransfer } = await loadSettingsApi()
  await validateUserDataTransfer(file)
  await importUserDataTransfer(file)

  // Then: 両エンドポイントへ同じBlobをapplication/jsonで送信する。
  assert.deepEqual(
    calls.map((call) => ({
      url: String(call.input),
      method: call.init?.method,
      contentType: new Headers(call.init?.headers).get('Content-Type'),
      body: call.init?.body,
    })),
    [
      {
        url: 'http://localhost:3000/internal/me/data-transfer/validate',
        method: 'POST',
        contentType: 'application/json',
        body: file,
      },
      {
        url: 'http://localhost:3000/internal/me/data-transfer/import',
        method: 'POST',
        contentType: 'application/json',
        body: file,
      },
    ]
  )
})

test('データ移行の検証はnullの配列フィールドを空配列へ正規化する', async () => {
  // Given: 検証上の問題なしをnullで返すレスポンス。
  const file = new Blob(['{"signed":true}'], { type: 'application/json' })
  installFetchRecorder(() =>
    Response.json({
      importable: true,
      player_name: 'TEST',
      counts: {},
      blockers: null,
      unresolved_references: null,
      unresolved_reference_count: 0,
    })
  )

  // When: 移行ファイルを検証する。
  const { validateUserDataTransfer } = await loadSettingsApi()
  const validation = await validateUserDataTransfer(file)

  // Then: 描画側が常に配列として扱える結果を返す。
  assert.deepEqual(validation.blockers, [])
  assert.deepEqual(validation.unresolved_references, [])
})

test('ユーザー名変更は再認証トークンと新しいユーザー名をPUTする', async () => {
  // Given: 再認証トークン付きのユーザー名変更リクエスト。
  const calls = installFetchRecorder(() => Response.json({ username: 'newname' }))

  // When: 取得済みの再認証トークンでユーザー名を変更する。
  const { updateUsername } = await loadSettingsApi()
  await updateUsername('newname', 'reauth-token')

  // Then: ユーザー名変更エンドポイントへ必要な情報を送信する。
  assert.equal(String(calls[0]?.input), 'http://localhost:3000/internal/me/username')
  assert.equal(calls[0]?.init?.method, 'PUT')
  assert.equal(new Headers(calls[0]?.init?.headers).get('X-Reauth-Token'), 'reauth-token')
  assert.equal(new Headers(calls[0]?.init?.headers).get('Content-Type'), 'application/json')
  assert.equal(calls[0]?.init?.body, JSON.stringify({ username: 'newname' }))
})

test('データエクスポートは不正なファイル名を既定名へ置き換える', async () => {
  // Given: json以外の添付ファイル名を返すエクスポート応答。
  installFetchRecorder(
    () =>
      new Response('{"signed":true}', {
        headers: {
          'Content-Type': 'application/json',
          'Content-Disposition': 'attachment; filename="evil.txt"',
        },
      })
  )

  // When: ユーザーデータをエクスポートする。
  const { exportUserDataTransfer } = await loadSettingsApi()
  const result = await exportUserDataTransfer()

  // Then: 不正な指定名を使わず既定の移行ファイル名で返す。
  assert.equal(result.filename.includes('evil.txt'), false)
  assert.equal(result.filename.startsWith('chunisupport-transfer-'), true)
  assert.equal(result.filename.endsWith('.json'), true)
  assert.equal(await result.blob.text(), '{"signed":true}')
})
