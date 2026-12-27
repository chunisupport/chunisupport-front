import assert from 'node:assert/strict'
import test from 'node:test'
import type { PlayerRecordDTO } from '../types/api'
import { toggleOverPowerTargetDifficulty } from './overPowerTargetDifficultyToggle'
import {
  filterWeakChartAggregationRecords,
  inspectWeakCharts,
  parseWeakChartScoreInput,
  sortWeakChartOutliers,
  validateWeakChartScoreRange,
  WEAK_CHART_OP_TARGET_FILTER,
} from './weakChartInspector'

/**
 * テスト用の通常譜面レコードを生成する。
 *
 * @param score - 獲得スコア。
 * @param chartConst - 譜面定数。
 * @param isPlayed - プレイ済みか。
 * @param clearLamp - クリアランプ。
 * @param overrides - 上書きするレコード項目。
 * @returns テスト用レコード。
 */
const createRecord = (
  score: number,
  chartConst = 14.0,
  isPlayed = true,
  clearLamp: PlayerRecordDTO['clear_lamp'] = null,
  overrides: Partial<PlayerRecordDTO> = {}
): PlayerRecordDTO => ({
  is_played: isPlayed,
  is_op_target: false,
  updated_at: null,
  difficulty: 'MASTER',
  id: `${chartConst}-${score}`,
  title: `譜面 ${score}`,
  artist: 'テスト',
  const: chartConst,
  is_const_unknown: false,
  score,
  rating: 0,
  overpower: 0,
  justice_count: null,
  overpower_percent: 0,
  img: '',
  clear_lamp: clearLamp,
  combo_lamp: null,
  full_chain: null,
  slot: null,
  ...overrides,
})

/** 集計対象範囲を制限しないテスト用設定 */
const FULL_AGGREGATION_RANGE = {
  scoreMin: 0,
  scoreMax: 1010000,
  constMin: 1,
  constMax: 16,
} as const

test('理論値OP対象では現在のOP対象フラグではなく楽曲マスタの対象難易度を使う', () => {
  // Given: 現在のOP対象と理論値OP対象が反対になっている2曲。
  const records = [
    createRecord(1000000, 14, true, null, {
      id: 'song-1',
      difficulty: 'MASTER',
      is_op_target: true,
    }),
    createRecord(1005000, 15, true, null, {
      id: 'song-1',
      difficulty: 'ULTIMA',
      is_op_target: false,
    }),
    createRecord(1004000, 14.5, true, null, {
      id: 'song-2',
      difficulty: 'MASTER',
      is_op_target: false,
    }),
    createRecord(1001000, 14, true, null, {
      id: 'song-2',
      difficulty: 'ULTIMA',
      is_op_target: true,
    }),
  ]
  const targetDifficultyBySongId = new Map([
    ['song-1', 'ULTIMA'] as const,
    ['song-2', 'MASTER'] as const,
  ])

  // When: 理論値OP対象だけに絞り込む。
  const result = filterWeakChartAggregationRecords(
    records,
    targetDifficultyBySongId,
    [WEAK_CHART_OP_TARGET_FILTER],
    FULL_AGGREGATION_RANGE
  )

  // Then: 各曲の楽曲マスタが示す難易度だけが残る。
  assert.deepEqual(
    result.map((record) => `${record.id}:${record.difficulty}`),
    ['song-1:ULTIMA', 'song-2:MASTER']
  )
})

test('理論値OP対象では未プレイ譜面と対象難易度を解決できないレコードを除外する', () => {
  // Given: 未プレイの理論値対象譜面、対象難易度なし、楽曲マスタなしのレコード。
  const records = [
    createRecord(0, 15, false, null, {
      id: 'unplayed',
      difficulty: 'ULTIMA',
    }),
    createRecord(1000000, 14, true, null, {
      id: 'without-target',
      difficulty: 'MASTER',
    }),
    createRecord(1000000, 14, true, null, {
      id: 'missing-song',
      difficulty: 'MASTER',
    }),
  ]
  const targetDifficultyBySongId = new Map([['unplayed', 'ULTIMA'] as const])

  // When: 理論値OP対象だけに絞り込む。
  const result = filterWeakChartAggregationRecords(
    records,
    targetDifficultyBySongId,
    [WEAK_CHART_OP_TARGET_FILTER],
    FULL_AGGREGATION_RANGE
  )

  // Then: フォールバックせず全件が除外される。
  assert.deepEqual(result, [])
})

test('通常難易度選択ではOP対象フラグに関係なく選択難易度だけを残す', () => {
  // Given: 現在のOP対象フラグが異なるMASTERとULTIMA。
  const records = [
    createRecord(1000000, 14, true, null, {
      id: 'song-1',
      difficulty: 'MASTER',
      is_op_target: false,
    }),
    createRecord(1005000, 15, true, null, {
      id: 'song-1',
      difficulty: 'ULTIMA',
      is_op_target: true,
    }),
  ]

  // When: MASTERを通常難易度として選択する。
  const result = filterWeakChartAggregationRecords(
    records,
    new Map([['song-1', 'ULTIMA']]),
    ['MASTER'],
    FULL_AGGREGATION_RANGE
  )

  // Then: OP対象フラグに関係なくMASTERだけが残る。
  assert.deepEqual(
    result.map((record) => record.difficulty),
    ['MASTER']
  )
})

test('集計対象のスコアと譜面定数は境界値を含む範囲で絞り込む', () => {
  // Given: スコアと譜面定数が集計範囲の内外にあるMASTER譜面。
  const records = [
    createRecord(999999, 14, true, null, { id: 'low-score' }),
    createRecord(1000000, 14, true, null, { id: 'lower-bound' }),
    createRecord(1005000, 15, true, null, { id: 'upper-bound' }),
    createRecord(1005001, 15, true, null, { id: 'high-score' }),
    createRecord(1001000, 13.9, true, null, { id: 'low-const' }),
    createRecord(1001000, 15.1, true, null, { id: 'high-const' }),
  ]

  // When: スコア1,000,000～1,005,000、定数14.0～15.0で絞り込む。
  const result = filterWeakChartAggregationRecords(records, new Map(), ['MASTER'], {
    scoreMin: 1000000,
    scoreMax: 1005000,
    constMin: 14,
    constMax: 15,
  })

  // Then: 両方の範囲に収まる境界値の譜面だけが残る。
  assert.deepEqual(
    result.map((record) => record.id),
    ['lower-bound', 'upper-bound']
  )
})

test('理論値OP対象と通常難易度は排他選択になる', () => {
  // Given: MASTERとULTIMAを選択中。
  const selected = ['MASTER', 'ULTIMA'] as const

  // When: 理論値OP対象を選び、解除後にMASTERを選び直す。
  const opTargetSelected = toggleOverPowerTargetDifficulty(selected, WEAK_CHART_OP_TARGET_FILTER)
  const opTargetCleared = toggleOverPowerTargetDifficulty(
    opTargetSelected,
    WEAK_CHART_OP_TARGET_FILTER
  )
  const masterSelected = toggleOverPowerTargetDifficulty(opTargetSelected, 'MASTER')

  // Then: 理論値OP対象は単独選択となり、解除と通常難易度への切り替えができる。
  assert.deepEqual(opTargetSelected, [WEAK_CHART_OP_TARGET_FILTER])
  assert.deepEqual(opTargetCleared, [])
  assert.deepEqual(masterSelected, ['MASTER'])
})

test('Tukey法の下側外れ値を苦手譜面として抽出すること', () => {
  // Given
  const records = [975000, 1000000, 1001000, 1002000, 1003000].map((score) => createRecord(score))

  // When
  const result = inspectWeakCharts(records)

  // Then
  assert.equal(result.outliers.length, 1)
  assert.equal(result.outliers[0].record.score, 975000)
  assert.equal(result.outliers[0].direction, 'LOW')
})

test('Tukey法の上側外れ値を得意かもしれない譜面として抽出すること', () => {
  // Given
  const records = [1000000, 1001000, 1002000, 1003000, 1010000].map((score) => createRecord(score))

  // When
  const result = inspectWeakCharts(records)

  // Then
  assert.equal(result.outliers.length, 1)
  assert.equal(result.outliers[0].record.score, 1010000)
  assert.equal(result.outliers[0].direction, 'HIGH')
})

test('下側は2倍で苦手譜面を絞り込むこと', () => {
  // Given: 対称1.5倍なら下限996500で外れ値になる996000を含む分布。
  // Q1=1000250、Q3=1002750、IQR=2500のため、新下限は995250になる。
  const records = [996000, 1000000, 1001000, 1002000, 1003000, 1004000].map((score) =>
    createRecord(score)
  )

  // When
  const result = inspectWeakCharts(records)

  // Then: 下側係数2では苦手譜面として抽出されない。
  assert.equal(result.outliers.length, 0)
})

test('上側は0.6倍で得意かもしれない譜面を拾うこと', () => {
  // Given: 対称1.5倍なら上限1007500で外れ値にならない1007000を含む分布。
  // Q1=1001250、Q3=1003750、IQR=2500のため、新上限は1005250になる。
  const records = [1000000, 1001000, 1002000, 1003000, 1004000, 1007000].map((score) =>
    createRecord(score)
  )

  // When
  const result = inspectWeakCharts(records)

  // Then: 上側係数0.6では得意かもしれない譜面として抽出される。
  assert.equal(result.outliers.length, 1)
  assert.equal(result.outliers[0].record.score, 1007000)
  assert.equal(result.outliers[0].direction, 'HIGH')
})

/** 外れ値の有無で集計対象を確かめるための、スコアが近い4件の基準レコード */
const BASE_SCORES = [1000000, 1001000, 1002000, 1003000]

/**
 * 基準レコードと判定対象のレコードを並べ、判定対象だけが外れ値になるか調べる。
 *
 * @param target - 判定対象のレコード。
 * @param chartConst - 基準レコードの譜面定数。
 * @param overrides - 基準レコードに上書きする項目。
 * @returns 外れ値として抽出されたレコードのID一覧。
 */
const inspectWithBase = (
  target: PlayerRecordDTO,
  chartConst = 14.0,
  overrides: Partial<PlayerRecordDTO> = {}
): string[] =>
  inspectWeakCharts([
    ...BASE_SCORES.map((score) => createRecord(score, chartConst, true, null, overrides)),
    target,
  ]).outliers.map(({ record }) => record.id)

test('未プレイ譜面を外れ値の計算から除外すること', () => {
  // Given: 含めれば外れ値になるスコア0の未プレイ譜面
  const unplayed = createRecord(0, 14.0, false)

  // When & Then
  assert.deepEqual(inspectWithBase(unplayed), [])
})

test('FAILED譜面とS未満の譜面も外れ値の計算に含めること', () => {
  // Given
  const failed = createRecord(975000, 14.0, true, 'FAILED')
  const belowS = createRecord(900000)

  // When & Then
  assert.deepEqual(inspectWithBase(failed), [failed.id])
  assert.deepEqual(inspectWithBase(belowS), [belowS.id])
})

test('理論値を超えるスコアは外れ値の計算から除外すること', () => {
  // Given: 含めれば得意側の外れ値になるスコア
  const overMax = createRecord(1010001)

  // When & Then
  assert.deepEqual(inspectWithBase(overMax), [])
})

test('譜面定数は小数点以下1桁で切り捨てて同じ分布として集計すること', () => {
  // Given: 13.7 の基準レコードと、13.79 の低スコア譜面
  const target = createRecord(975000, 13.79)

  // When & Then: 同じ分布に入るため外れ値になる
  assert.deepEqual(inspectWithBase(target, 13.7), [target.id])
})

test('譜面定数が異なる譜面は別の分布として集計すること', () => {
  // Given: 14.0 の基準レコードと、12.0 の低スコア譜面
  const target = createRecord(975000, 12.0)

  // When & Then: 1件だけの分布になるため外れ値にならない
  assert.deepEqual(inspectWithBase(target), [])
})

test('レベル10未満やMASTER以外の譜面も外れ値の計算に含めること', () => {
  // Given: 9.5 の EXPERT 基準レコードと、ULTIMA の低スコア譜面
  const target = createRecord(975000, 9.5, true, null, { difficulty: 'ULTIMA' })

  // When & Then
  assert.deepEqual(inspectWithBase(target, 9.5, { difficulty: 'EXPERT' }), [target.id])
})

test('苦手譜面一覧を指定列と方向でソートできること', () => {
  // Given
  const lowerScore = { record: createRecord(980000, 14.0), direction: 'LOW' as const, distance: 1 }
  const higherScore = {
    record: createRecord(1000000, 13.0),
    direction: 'LOW' as const,
    distance: 2,
  }

  // When
  const ascending = sortWeakChartOutliers([higherScore, lowerScore], 'score', 'asc')
  const descending = sortWeakChartOutliers([higherScore, lowerScore], 'const', 'desc')

  // Then
  assert.deepEqual(
    ascending.map(({ record }) => record.score),
    [980000, 1000000]
  )
  assert.deepEqual(
    descending.map(({ record }) => record.const),
    [14.0, 13.0]
  )
})

test('苦手譜面一覧の難易度ソートはゲーム内の難易度順になること', () => {
  // Given: アルファベット順ではADVANCEDがBASICより前になる難易度の組み合わせ。
  const outliers = (['MASTER', 'ADVANCED', 'ULTIMA', 'BASIC', 'EXPERT'] as const).map(
    (difficulty, index) => ({
      record: createRecord(980000 + index, 14.0, true, null, { difficulty }),
      direction: 'LOW' as const,
      distance: 1,
    })
  )

  // When: 難易度列で昇順・降順にソートする。
  const ascending = sortWeakChartOutliers(outliers, 'difficulty', 'asc')
  const descending = sortWeakChartOutliers(outliers, 'difficulty', 'desc')

  // Then: BASIC → ADVANCED → EXPERT → MASTER → ULTIMA の順（降順はその逆）に並ぶ。
  assert.deepEqual(
    ascending.map(({ record }) => record.difficulty),
    ['BASIC', 'ADVANCED', 'EXPERT', 'MASTER', 'ULTIMA']
  )
  assert.deepEqual(
    descending.map(({ record }) => record.difficulty),
    ['ULTIMA', 'MASTER', 'EXPERT', 'ADVANCED', 'BASIC']
  )
})

test('選択中の通常難易度を1件だけ解除できること', () => {
  // Given: MASTERとULTIMAを選択中。
  const selected = ['MASTER', 'ULTIMA'] as const

  // When: MASTERを解除する。
  const result = toggleOverPowerTargetDifficulty(selected, 'MASTER')

  // Then: MASTERだけが外れてULTIMAが残る。
  assert.deepEqual(result, ['ULTIMA'])
})

test('下側フェンスと一致するスコアを苦手譜面にしないこと', () => {
  // Given: 最小値1000000が下側フェンスと一致する分布。
  const records = [1000000, 1002000, 1002500, 1003000, 1003500].map((score) => createRecord(score))

  // When: 苦手譜面を分析する。
  const result = inspectWeakCharts(records)

  // Then: 境界値を含めて外れ値なしになる。
  assert.equal(result.outliers.length, 0)
})

test('上側フェンスと一致するスコアを得意譜面にしないこと', () => {
  // Given: 最大値1004500が上側フェンスと一致する分布。
  const records = [1000000, 1000500, 1001000, 1003000, 1004500].map((score) => createRecord(score))

  // When: 苦手譜面を分析する。
  const result = inspectWeakCharts(records)

  // Then: 境界値を含めて外れ値なしになる。
  assert.equal(result.outliers.length, 0)
})

test('ソートキーまたは方向の片方だけ未指定なら元の並びを返すこと', () => {
  // Given: スコア昇順の外れ値2件。
  const lowerScore = { record: createRecord(980000, 14.0), direction: 'LOW' as const, distance: 1 }
  const higherScore = {
    record: createRecord(1000000, 13.0),
    direction: 'LOW' as const,
    distance: 2,
  }
  const outliers = [lowerScore, higherScore]

  // When: キーまたは方向の片方だけ未指定でソートする。
  const keyMissing = sortWeakChartOutliers(outliers, null, 'asc')
  const directionMissing = sortWeakChartOutliers(outliers, 'score', null)

  // Then: どちらも元の配列をそのまま返す。
  assert.strictEqual(keyMissing, outliers)
  assert.strictEqual(directionMissing, outliers)
  assert.deepEqual(
    directionMissing.map(({ record }) => record.score),
    [980000, 1000000]
  )
})

test('旧苦手譜面インスペクターのスコア入力は空文字・空白・不正値を拒否し、0と理論値を含む整数を受理すること', () => {
  // Given / When / Then: 空欄・空白・負数・上限超過・小数・小数点のみ・非数値は null
  for (const invalid of ['', '   ', '-1', '1010001', '1000000.5', '.', 'abc']) {
    assert.equal(parseWeakChartScoreInput(invalid), null, invalid)
  }

  // Given / When / Then: 0 ～ 1,010,000 の整数（前後空白あり含む）は数値へ変換される
  assert.equal(parseWeakChartScoreInput('0'), 0)
  assert.equal(parseWeakChartScoreInput(' 0 '), 0)
  assert.equal(parseWeakChartScoreInput('1010000'), 1010000)
})

test('旧苦手譜面インスペクターのスコア範囲検証は空欄・不正値・範囲逆転を検出し、有効な範囲を返すこと', () => {
  // Given / When / Then: 空欄・空白・不正値は invalid
  assert.deepEqual(validateWeakChartScoreRange('', '1010000'), {
    valid: false,
    min: null,
    max: null,
    error: 'invalid',
  })
  assert.deepEqual(validateWeakChartScoreRange('0', '   '), {
    valid: false,
    min: null,
    max: null,
    error: 'invalid',
  })
  assert.deepEqual(validateWeakChartScoreRange('1000000.5', '1010000'), {
    valid: false,
    min: null,
    max: null,
    error: 'invalid',
  })
  assert.deepEqual(validateWeakChartScoreRange('abc', '1010000'), {
    valid: false,
    min: null,
    max: null,
    error: 'invalid',
  })

  // Given / When / Then: 最小値が最大値を超える場合は reversed
  assert.deepEqual(validateWeakChartScoreRange('1005000', '1000000'), {
    valid: false,
    min: null,
    max: null,
    error: 'reversed',
  })
  assert.deepEqual(validateWeakChartScoreRange('1000000', '0'), {
    valid: false,
    min: null,
    max: null,
    error: 'reversed',
  })

  // Given / When / Then: min <= max の明示的な0・全範囲・通常範囲は valid
  assert.deepEqual(validateWeakChartScoreRange('0', '0'), {
    valid: true,
    min: 0,
    max: 0,
    error: null,
  })
  assert.deepEqual(validateWeakChartScoreRange('0', '1010000'), {
    valid: true,
    min: 0,
    max: 1010000,
    error: null,
  })
  assert.deepEqual(validateWeakChartScoreRange('1000000', '1010000'), {
    valid: true,
    min: 1000000,
    max: 1010000,
    error: null,
  })
})
