import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildAdminChartRankingPath,
  buildAdminPlayerRankingPath,
  buildAdminWorldsendChartRankingPath,
  buildFriendVsPath,
  buildSongChartDetailPath,
  buildSongDetailPath,
  buildWorldsendChartDetailPath,
  buildWorldsendSongDetailPath,
  CHART_DETAIL_FROM_SONG_DETAIL_STATE,
  isChartDetailFromSongDetailState,
  parsePlayerRankMetric,
} from './routes'

test('フレンドVSパスは比較相手のユーザー名をクエリにエンコードする', () => {
  // Given
  const friendUsername = 'iroha&test'

  // When
  const path = buildFriendVsPath(friendUsername)

  // Then
  assert.equal(path, '/tools/friend-vs?friend=iroha%26test')
})

test('管理者向け通常譜面ランキングパスは表示IDと難易度をエンコードする', () => {
  // Given: URL予約文字を含む表示IDと小文字の難易度。
  const displayId = 'A/B C'

  // When: 通常譜面ランキング画面のパスを生成する。
  const result = buildAdminChartRankingPath(displayId, 'ultima')

  // Then: 表示IDが安全にエンコードされ、難易度が大文字へ正規化される。
  assert.equal(result, '/admin/chart-rankings/songs/A%2FB%20C/charts/ULTIMA')
})

test("管理者向けWORLD'S END譜面ランキングパスは表示IDをエンコードする", () => {
  // Given: URL予約文字を含む表示ID。
  const displayId = 'WE/A B'

  // When: WORLD'S END譜面ランキング画面のパスを生成する。
  const result = buildAdminWorldsendChartRankingPath(displayId)

  // Then: 表示IDがパス要素として安全にエンコードされる。
  assert.equal(result, '/admin/chart-rankings/worldsend-songs/WE%2FA%20B')
})

test('管理者向けプレイヤー順位ランキングパスは計算OVER POWERのときだけ指標をクエリに含める', () => {
  // When: 両方の指標でパスを生成する。
  const rating = buildAdminPlayerRankingPath('rating')
  const overpower = buildAdminPlayerRankingPath('overpower')

  // Then: 既定の計算レートはクエリを省き、生成したクエリから同じ指標を読み取れる。
  assert.equal(rating, '/admin/player-rankings')
  assert.equal(overpower, '/admin/player-rankings?metric=overpower')
  assert.equal(parsePlayerRankMetric(new URL(overpower, 'https://example.com').search), 'overpower')
})

test('プレイヤー順位の指標は計算OVER POWER以外の指定を計算レートとして読み取る', () => {
  // When & Then: 未指定や不明な値は既定の計算レートになる。
  assert.equal(parsePlayerRankMetric(''), 'rating')
  assert.equal(parsePlayerRankMetric('?metric=unknown'), 'rating')
  assert.equal(parsePlayerRankMetric('?foo=1&metric=overpower'), 'overpower')
})

test('通常楽曲詳細パスは表示IDと難易度をエンコードする', () => {
  // Given: URLエンコードが必要な表示IDと大文字難易度。
  const displayId = 'A/B C'

  // When: 通常楽曲詳細パスを生成する。
  const result = buildSongDetailPath(displayId, 'ULTIMA')

  // Then: 表示IDはエンコードされ、難易度はクエリ向けに小文字化される。
  assert.equal(result, '/songs/A%2FB%20C?diff=ultima')
})

test("WORLD'S END 楽曲詳細パスは表示IDをエンコードする", () => {
  // Given: URLエンコードが必要な表示ID。
  const displayId = 'A/B C'

  // When: WORLD'S END 楽曲詳細パスを生成する。
  const result = buildWorldsendSongDetailPath(displayId)

  // Then: WORLD'S END 用の詳細パスが生成される。
  assert.equal(result, '/songs/worldsend/A%2FB%20C')
})

test('通常譜面詳細パスは表示IDと難易度をエンコードする', () => {
  // Given: URL 予約文字と空白を含む表示ID。
  const displayId = 'A/B C'

  // When: 通常譜面詳細パスを生成する。
  const result = buildSongChartDetailPath(displayId, 'MASTER')

  // Then: 表示IDがパス要素として安全にエンコードされ、難易度は小文字クエリになる。
  assert.equal(result, '/songs/A%2FB%20C/chart-detail?diff=master')
})

test("WORLD'S END 譜面詳細パスは表示IDをエンコードする", () => {
  // Given: URL 予約文字と空白を含む表示ID。
  const displayId = 'A/B C'

  // When: WORLD'S END 譜面詳細パスを生成する。
  const result = buildWorldsendChartDetailPath(displayId)

  // Then: 表示IDがパス要素として安全にエンコードされる。
  assert.equal(result, '/songs/worldsend/A%2FB%20C/chart-detail')
})

test('楽曲詳細から譜面詳細へ遷移した state を判定する', () => {
  // Given: 楽曲詳細からの遷移 state。
  const state = CHART_DETAIL_FROM_SONG_DETAIL_STATE

  // When: state を判定する。
  const result = isChartDetailFromSongDetailState(state)

  // Then: 楽曲詳細からの遷移として扱われる。
  assert.equal(result, true)
})

test('異なる state は楽曲詳細からの譜面詳細遷移として扱わない', () => {
  // Given: 別画面から渡された state。
  const state = { source: 'record' }

  // When: state を判定する。
  const result = isChartDetailFromSongDetailState(state)

  // Then: 楽曲詳細からの遷移として扱われない。
  assert.equal(result, false)
})
