import assert from 'node:assert/strict'
import test from 'node:test'

import type { PlayerDataResult, PlayerDataStatisticsGroup } from '../types/api'
import {
  commitRegisterScore,
  normalizePlayerDataResult,
  requestChangedSongMasters,
} from './registerScoreCommit'

/** 保存済み最新更新結果のschema version 3以前で欠落しうるランプ別件数の項目 */
const LAMP_STATISTIC_KEYS = [
  'fch_platinum',
  'fch_rainbow',
  'hard',
  'brave',
  'absolute',
  'catastrophy',
] as const

/** テスト用の統計グループを生成する */
const createStatisticsGroup = (after = 0): PlayerDataStatisticsGroup => ({
  total_high_score: { before: 0, after, delta: after },
  record_statistics: Object.fromEntries(
    [
      'aj',
      'fc',
      'clr',
      'fch',
      'max',
      'sss_plus',
      'sss',
      'ss_plus',
      'ss',
      's_plus',
      's',
      ...LAMP_STATISTIC_KEYS,
    ].map((key) => [key, { before: 0, after: 0, delta: 0 }])
  ) as unknown as PlayerDataStatisticsGroup['record_statistics'],
})

const createPlayerDataResult = (overrides: Partial<PlayerDataResult> = {}): PlayerDataResult => ({
  app_ver: '0.0.1a',
  imported_at: '2026-06-10T00:00:00Z',
  profile: {
    name: 'TEST',
    level: 1,
    rating: null,
    class_emblem: null,
    class_emblem_base: null,
    possession: 'normal',
    last_played_at: null,
    overpower_value: null,
    overpower_percent: null,
  },
  summary: {
    name: 'TEST',
    level: 1,
    rating: null,
    last_played_at: null,
    overpower_value: null,
    overpower_percentage: null,
  },
  metric_diffs: {
    rating: { before: null, after: null, delta: null },
    overpower_value: { before: null, after: null, delta: null },
    overpower_percent: { before: null, after: null, delta: null },
  },
  statistics: {
    overall: createStatisticsGroup(),
    by_difficulty: {
      BASIC: createStatisticsGroup(),
      ADVANCED: createStatisticsGroup(),
      EXPERT: createStatisticsGroup(),
      MASTER: createStatisticsGroup(),
      ULTIMA: createStatisticsGroup(),
      WE: createStatisticsGroup(),
    },
  },
  counts: {
    standard_records_upserted: 0,
    worldsend_records_upserted: 0,
    standard_records_skipped: 0,
    worldsend_records_skipped: 0,
    honors_skipped: 0,
    standard_records_actually_changed: 0,
    worldsend_records_actually_changed: 0,
    course_records_upserted: 0,
    course_records_skipped: 0,
    course_records_actually_changed: 0,
  },
  changes: [],
  skipped_records: [],
  ...overrides,
})

test('normalizePlayerDataResult: 配列フィールドがAPI型とずれてnullの場合も空配列へ正規化する', () => {
  // Given: ステージングAPIなどで配列フィールドがnullになったレスポンスを受け取った状態。
  const result = createPlayerDataResult({
    changes: null,
    skipped_records: null,
  } as unknown as Partial<PlayerDataResult>)

  // When: 画面表示前に登録結果を正規化する。
  const normalized = normalizePlayerDataResult(result)

  // Then: 差分表示ロジックがsomeやForを安全に使える配列になる。
  assert.deepEqual(normalized.changes, [])
  assert.deepEqual(normalized.skipped_records, [])
})

test('normalizePlayerDataResult: 最新更新結果にskipped_recordsがなくても空配列で補完する', () => {
  // Given: 最新更新結果APIと同様に診断用スキップ詳細を含まないレスポンス。
  const { skipped_records: _skippedRecords, ...latestUpdate } = createPlayerDataResult()

  // When: 既存の更新差分レポート用に結果を正規化する。
  const normalized = normalizePlayerDataResult(latestUpdate)

  // Then: 登録直後と同じ表示用結果として扱える。
  assert.deepEqual(normalized.skipped_records, [])
})

test('normalizePlayerDataResult: schema version 1では全メトリクス差分をnullで補完する', () => {
  // Given: メトリクス差分を持たないschema version 1の保存済み結果。
  const { metric_diffs: _metricDiffs, ...updateWithoutMetricDiffs } = createPlayerDataResult()
  const version1Update = { ...updateWithoutMetricDiffs, schema_version: 1 }

  // When: 既存の更新差分レポート用に結果を正規化する。
  const normalized = normalizePlayerDataResult(version1Update)

  // Then: 現在値を維持しつつ、すべてのメトリクス差分を非表示にできる。
  assert.deepEqual(normalized.metric_diffs, {
    rating: { before: null, after: null, delta: null },
    overpower_value: { before: null, after: null, delta: null },
    overpower_percent: { before: null, after: null, delta: null },
  })
})

test('normalizePlayerDataResult: schema version 2では欠落したOP%差分だけをnullで補完する', () => {
  // Given: レートとOVER POWER値の差分だけを持つschema version 2の保存済み結果。
  const version2MetricDiffs = {
    rating: { before: 16, after: 16.0125, delta: 0.0125 },
    overpower_value: { before: 100, after: 103.787, delta: 3.787 },
  }
  const version2Update = {
    ...createPlayerDataResult({ metric_diffs: version2MetricDiffs }),
    schema_version: 2,
  }

  // When: 既存の更新差分レポート用に結果を正規化する。
  const normalized = normalizePlayerDataResult(version2Update)

  // Then: 既存差分は維持し、未保存だったOP%差分だけを非表示にできる。
  assert.deepEqual(normalized.metric_diffs, {
    ...version2MetricDiffs,
    overpower_percent: { before: null, after: null, delta: null },
  })
})

test('normalizePlayerDataResult: schema version 3ではOP%差分を維持する', () => {
  // Given: OP%を含む全メトリクス差分を持つschema version 3の保存済み結果。
  const version3MetricDiffs = {
    rating: { before: 16, after: 16.0125, delta: 0.0125 },
    overpower_value: { before: 100, after: 103.787, delta: 3.787 },
    overpower_percent: { before: 98.75309, after: 98.76543, delta: 0.01234 },
  }
  const version3Update = {
    ...createPlayerDataResult({ metric_diffs: version3MetricDiffs }),
    schema_version: 3,
  }

  // When: 最新形式の更新差分レポート用に結果を正規化する。
  const normalized = normalizePlayerDataResult(version3Update)

  // Then: APIが返したOP%差分を含む全メトリクス差分をそのまま利用できる。
  assert.deepEqual(normalized.metric_diffs, version3MetricDiffs)
})

test("normalizePlayerDataResult: 難易度別統計が欠落した場合も固定5難易度とWORLD'S ENDへ正規化する", () => {
  // Given: 一部難易度の統計だけが返った状態。
  const result = createPlayerDataResult({
    statistics: {
      overall: createStatisticsGroup(),
      by_difficulty: { MASTER: createStatisticsGroup(1_000_000) },
    },
  } as unknown as Partial<PlayerDataResult>)

  // When: 画面表示前に登録結果を正規化する。
  const normalized = normalizePlayerDataResult(result)

  // Then: 結果ビューが固定順の全難易度を安全に表示できる。
  assert.equal(normalized.statistics.by_difficulty.MASTER.total_high_score.after, 1_000_000)
  assert.equal(normalized.statistics.by_difficulty.BASIC.record_statistics.s_plus.after, 0)
  assert.equal(normalized.statistics.by_difficulty.BASIC.record_statistics.s.after, 0)
  assert.deepEqual(Object.keys(normalized.statistics.by_difficulty), [
    'BASIC',
    'ADVANCED',
    'EXPERT',
    'MASTER',
    'ULTIMA',
    'WE',
  ])
})

test('normalizePlayerDataResult: ランプ別件数が欠落した旧形式は件数と増減をnullで補完する', () => {
  // Given: ランプ別件数を返さない旧形式の統計。
  const legacyGroup = createStatisticsGroup()
  for (const key of LAMP_STATISTIC_KEYS) {
    delete (
      legacyGroup.record_statistics as Partial<PlayerDataStatisticsGroup['record_statistics']>
    )[key]
  }
  const result = createPlayerDataResult({
    statistics: {
      overall: legacyGroup,
      by_difficulty: { MASTER: legacyGroup },
    },
  } as unknown as Partial<PlayerDataResult>)

  // When: APIレスポンスを画面表示用に正規化する。
  const normalized = normalizePlayerDataResult(result)

  // Then: 件数を表示できない項目として扱える。
  const unknownDiff = { before: null, after: null, delta: null }
  for (const group of [
    normalized.statistics.overall,
    normalized.statistics.by_difficulty.MASTER,
    normalized.statistics.by_difficulty.WE,
  ]) {
    for (const key of LAMP_STATISTIC_KEYS) {
      assert.deepEqual(group.record_statistics[key], unknownDiff)
    }
  }
})

test('normalizePlayerDataResult: 統計グループ内のS系項目が欠落した場合はゼロ値で補完する', () => {
  // Given: APIがS+とSをまだ返さない統計グループ。
  const statisticsGroupWithoutSRanks = createStatisticsGroup(1_000_000) as unknown as {
    total_high_score: PlayerDataStatisticsGroup['total_high_score']
    record_statistics: Omit<PlayerDataStatisticsGroup['record_statistics'], 's_plus' | 's'>
  }
  delete (
    statisticsGroupWithoutSRanks.record_statistics as Partial<
      PlayerDataStatisticsGroup['record_statistics']
    >
  ).s_plus
  delete (
    statisticsGroupWithoutSRanks.record_statistics as Partial<
      PlayerDataStatisticsGroup['record_statistics']
    >
  ).s
  const result = createPlayerDataResult({
    statistics: {
      overall: statisticsGroupWithoutSRanks,
      by_difficulty: { MASTER: statisticsGroupWithoutSRanks },
    } as unknown as PlayerDataResult['statistics'],
  })

  // When: APIレスポンスを画面表示用に正規化する。
  const normalized = normalizePlayerDataResult(result)

  // Then: 全体と難易度別のS系項目が安全に描画できる。
  assert.deepEqual(normalized.statistics.overall.record_statistics.s_plus, {
    before: 0,
    after: 0,
    delta: 0,
  })
  assert.deepEqual(normalized.statistics.by_difficulty.MASTER.record_statistics.s, {
    before: 0,
    after: 0,
    delta: 0,
  })
})

test('requestChangedSongMasters: 通常譜面だけの差分では通常マスタ取得だけ開始する', () => {
  // Given: 通常譜面の差分だけがある登録結果。
  const calls: string[] = []
  const result = createPlayerDataResult({
    changes: [
      {
        record_type: 'standard',
        change_type: 'new',
        idx: '1',
        diff: 'MASTER',
        before: null,
        after: { score: 1_000_000, clear_lamp: 'CLEAR', combo_lamp: null, full_chain: null },
      },
    ],
  })

  // When: 差分に必要な楽曲マスタの読み込みを要求する。
  requestChangedSongMasters(result, {
    ensureSongsLoaded: () => calls.push('standard'),
    ensureWorldsendSongsLoaded: () => calls.push('worldsend'),
  })

  // Then: 通常マスタ取得だけが開始される。
  assert.deepEqual(calls, ['standard'])
})

test("requestChangedSongMasters: WORLD'S ENDだけの差分ではWORLD'S ENDマスタ取得だけ開始する", () => {
  // Given: WORLD'S ENDの差分だけがある登録結果。
  const calls: string[] = []
  const result = createPlayerDataResult({
    changes: [
      {
        record_type: 'worldsend',
        change_type: 'new',
        idx: '2',
        diff: 'WE',
        before: null,
        after: { score: 990_000, clear_lamp: 'CLEAR', combo_lamp: null, full_chain: null },
      },
    ],
  })

  // When: 差分に必要な楽曲マスタの読み込みを要求する。
  requestChangedSongMasters(result, {
    ensureSongsLoaded: () => calls.push('standard'),
    ensureWorldsendSongsLoaded: () => calls.push('worldsend'),
  })

  // Then: WORLD'S ENDマスタ取得だけが開始される。
  assert.deepEqual(calls, ['worldsend'])
})

test("requestChangedSongMasters: 通常譜面とWORLD'S ENDの差分に応じたマスタ取得だけ開始する", () => {
  // Given: 通常譜面とWORLD'S ENDの差分が混在している登録結果。
  const calls: string[] = []
  const result = createPlayerDataResult({
    changes: [
      {
        record_type: 'standard',
        change_type: 'new',
        idx: '1',
        diff: 'MASTER',
        before: null,
        after: { score: 1_000_000, clear_lamp: 'CLEAR', combo_lamp: null, full_chain: null },
      },
      {
        record_type: 'worldsend',
        change_type: 'new',
        idx: '2',
        diff: 'WE',
        before: null,
        after: { score: 990_000, clear_lamp: 'CLEAR', combo_lamp: null, full_chain: null },
      },
    ],
  })

  // When: 差分に必要な楽曲マスタの読み込みを要求する。
  requestChangedSongMasters(result, {
    ensureSongsLoaded: () => calls.push('standard'),
    ensureWorldsendSongsLoaded: () => calls.push('worldsend'),
  })

  // Then: 両方のマスタ取得が開始される。
  assert.deepEqual(calls, ['standard', 'worldsend'])
})

test('commitRegisterScore: 登録結果を正規化して返す', async () => {
  // Given: 登録APIが成功する状態。
  const result = createPlayerDataResult()
  let cacheCleared = false
  let friendRankingsInvalidated = false

  // When: スコア登録確定処理を実行する。
  const committed = await commitRegisterScore(
    { uploadToken: '11111111-1111-4111-8111-111111111111' },
    {
      commitPlayerData: async () => result,
      clearUserApiCache: async () => {
        cacheCleared = true
      },
      invalidateFriendRankings: async () => {
        friendRankingsInvalidated = true
      },
      ensureSongsLoaded: () => {},
      ensureWorldsendSongsLoaded: () => {},
    }
  )

  // Then: 登録結果を画面へ返す。
  assert.deepEqual(committed.result, result)
  assert.equal(cacheCleared, true)
  assert.equal(friendRankingsInvalidated, true)
})

for (const { name, confirmed, expected } of [
  { name: '確認の指定がなければ未確認として確定する', confirmed: undefined, expected: false },
  { name: '本人確認後は確認済みとして確定する', confirmed: true, expected: true },
]) {
  test(`commitRegisterScore: ${name}`, async () => {
    // Given: 確定APIへの指定を記録する。
    const received: Array<[string, boolean]> = []

    // When: スコア登録確定処理を実行する。
    await commitRegisterScore(
      { uploadToken: '11111111-1111-4111-8111-111111111111', confirmed },
      {
        commitPlayerData: async (uploadToken, confirmedArg) => {
          received.push([uploadToken, confirmedArg])
          return createPlayerDataResult()
        },
        clearUserApiCache: async () => {},
        invalidateFriendRankings: async () => {},
        ensureSongsLoaded: () => {},
        ensureWorldsendSongsLoaded: () => {},
      }
    )

    // Then: 確認の有無をAPIへ渡す。
    assert.deepEqual(received, [['11111111-1111-4111-8111-111111111111', expected]])
  })
}

test('commitRegisterScore: 補助更新の完了前に確定結果を返す', async () => {
  // Given: 保存は成功するが、補助更新はまだ終わらない。
  const result = createPlayerDataResult()
  let finishBackground!: () => void
  const background = new Promise<void>((resolve) => {
    finishBackground = resolve
  })

  // When: スコアを確定する。
  const commit = commitRegisterScore(
    { uploadToken: '11111111-1111-4111-8111-111111111111' },
    {
      commitPlayerData: async () => result,
      clearUserApiCache: () => background,
      invalidateFriendRankings: () => background,
      ensureSongsLoaded: () => {},
      ensureWorldsendSongsLoaded: () => {},
    }
  )

  // Then: 補助更新が保留中でも結果を受け取れる。
  try {
    const first = await Promise.race([commit, new Promise((resolve) => setImmediate(resolve))])
    assert.deepEqual(first, { result })
  } finally {
    finishBackground()
  }
})

for (const failure of ['両方', 'キャッシュ削除だけ', 'ランキング無効化だけ'] as const) {
  test(`commitRegisterScore: ${failure}が失敗しても両処理を試み登録結果を返す`, async () => {
    // Given: スコア登録は成功し、指定した派生キャッシュ更新が失敗する状態。
    const result = createPlayerDataResult()
    const calls: string[] = []

    // When: スコア登録確定処理を実行する。
    const committed = await commitRegisterScore(
      { uploadToken: '11111111-1111-4111-8111-111111111111' },
      {
        commitPlayerData: async () => result,
        clearUserApiCache: async () => {
          calls.push('cache')
          if (failure !== 'ランキング無効化だけ') throw new Error('IndexedDB error')
        },
        invalidateFriendRankings: async () => {
          calls.push('rankings')
          if (failure !== 'キャッシュ削除だけ') throw new Error('Query invalidation error')
        },
        ensureSongsLoaded: () => {},
        ensureWorldsendSongsLoaded: () => {},
      }
    )

    // Then: 両方の処理を試み、登録結果全体を維持する。
    assert.deepEqual(calls, ['cache', 'rankings'])
    assert.deepEqual(committed.result, result)
  })
}

test('commitRegisterScore: APIのnull配列と欠落した統計を補完して返す', async () => {
  // Given: 配列がnullで統計が返却されない登録結果。
  const expected = createPlayerDataResult()
  const response = { ...expected, changes: null, skipped_records: null, statistics: undefined }

  // When: ユースケース経由で登録を確定する。
  const committed = await commitRegisterScore(
    { uploadToken: '11111111-1111-4111-8111-111111111111' },
    {
      commitPlayerData: async () => response as unknown as PlayerDataResult,
      clearUserApiCache: async () => {},
      invalidateFriendRankings: async () => {},
      ensureSongsLoaded: () => {},
      ensureWorldsendSongsLoaded: () => {},
    }
  )

  // Then: 配列・全体統計・全難易度の統計を補完し、他の項目も維持する。ランプ別件数は表示できない値で補う。
  const expectedWithUnknownLamps = structuredClone(expected)
  for (const group of [
    expectedWithUnknownLamps.statistics.overall,
    ...Object.values(expectedWithUnknownLamps.statistics.by_difficulty),
  ]) {
    for (const key of LAMP_STATISTIC_KEYS) {
      group.record_statistics[key] = { before: null, after: null, delta: null }
    }
  }
  assert.deepEqual(committed.result, expectedWithUnknownLamps)
})
