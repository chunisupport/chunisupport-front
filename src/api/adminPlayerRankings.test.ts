import assert from 'node:assert/strict'
import test from 'node:test'
import { installFetchRecorder, loadTestModule } from '../test/setupTestEnvironment'

/**
 * モジュール内定数をテストごとに再評価して管理者向けプレイヤー順位ランキングAPIを読み込む。
 * @returns 管理者向けプレイヤー順位ランキングAPIモジュール。
 */
const loadAdminPlayerRankingsApi = () =>
  loadTestModule((cacheKey) => import(`./adminPlayerRankings.ts?cache=${cacheKey}`))

test('管理者向けプレイヤー順位ランキングAPIは指標ごとのパスを呼び出す', async () => {
  // Given: 空のランキングを返すAPIとキャンセルシグナル。
  const calls = installFetchRecorder(() => Response.json({ ranking: [] }))
  const { fetchAdminPlayerRanking } = await loadAdminPlayerRankingsApi()
  const controller = new AbortController()

  // When: 両方の指標でランキングを取得する。
  await fetchAdminPlayerRanking('rating', controller.signal)
  await fetchAdminPlayerRanking('overpower')

  // Then: 指標ごとのAPIパスとキャンセルシグナルが設定される。
  assert.equal(String(calls[0]?.input), 'http://localhost:3000/internal/admin/rating-rankings')
  assert.equal(calls[0]?.init?.signal, controller.signal)
  assert.equal(String(calls[1]?.input), 'http://localhost:3000/internal/admin/overpower-rankings')
})
