import assert from 'node:assert/strict'
import test from 'node:test'
import type { PlayerRecordDTO } from '../types/api'
import {
  buildRequiredScoresByConstant,
  calculateBestAverageFromOverall,
  calculateFrameInsertionPreview,
  calculateMinScoreForSingleRating,
  calculateNewAverageFromOverall,
  calculateOverallFromFrames,
  calculateSingleRatingFromScore,
  calculateTargetRatingPlan,
  solveFrameRatingField,
} from './ratingCalculator'

const createMockRecord = (rating: number, index: number): PlayerRecordDTO =>
  ({
    id: `song-${index}`,
    title: `Song ${index}`,
    difficulty: 'MASTER',
    level: '14',
    const: 14.0,
    is_const_unknown: false,
    score: 1_007_500,
    rating,
    overpower_value: 80,
    overpower_max: 85,
    clear_lamp: 'CLEAR',
    combo_lamp: 'NONE',
    full_chain: 'NONE',
    slot_id: index + 1,
    slot_order: index + 1,
    updated_at: '2026-01-01T00:00:00Z',
  }) as unknown as PlayerRecordDTO

test('calculateSingleRatingFromScore はスコアと譜面定数から単曲レートを算出できること', () => {
  // Given
  const chartConstant = 14.5

  // When / Then
  assert.equal(calculateSingleRatingFromScore(1_007_500, chartConstant), 16.5)
  assert.equal(calculateSingleRatingFromScore(1_009_000, chartConstant), 16.65)
  assert.equal(calculateSingleRatingFromScore(1_005_000, chartConstant), 16.0)
  assert.equal(calculateSingleRatingFromScore(1_000_000, chartConstant), 15.5)
})

test('calculateMinScoreForSingleRating は目標単曲レートを達成する最小スコアを厳密に逆算できること', () => {
  // Given
  const chartConstant = 14.5

  // When
  const sss = calculateMinScoreForSingleRating(16.5, chartConstant)
  const sssPlus = calculateMinScoreForSingleRating(16.65, chartConstant)
  const mid = calculateMinScoreForSingleRating(16.55, chartConstant)

  // Then
  assert.deepEqual(sss, { status: 'reachable', minScore: 1_007_500, achievedRating: 16.5 })
  assert.deepEqual(sssPlus, { status: 'reachable', minScore: 1_009_000, achievedRating: 16.65 })
  assert.deepEqual(mid, { status: 'reachable', minScore: 1_008_000, achievedRating: 16.55 })
})

test('calculateMinScoreForSingleRating は理論値を超える目標単曲レートで unreachable を返すこと', () => {
  // Given
  const chartConstant = 14.0
  const targetRating = 16.5

  // When
  const result = calculateMinScoreForSingleRating(targetRating, chartConstant)

  // Then
  assert.deepEqual(result, { status: 'unreachable', maxRating: 16.15 })
})

test('buildRequiredScoresByConstant は基準定数前後の必要スコア早見表を生成すること', () => {
  // Given
  const targetRating = 16.5
  const baseChartConstant = 14.5

  // When
  const rows = buildRequiredScoresByConstant(targetRating, baseChartConstant, 2)

  // Then
  assert.equal(rows.length, 5)
  assert.equal(rows[0]?.chartConstant, 14.3)
  assert.equal(rows[0]?.minScore, null)
  assert.equal(rows[1]?.chartConstant, 14.4)
  assert.equal(rows[1]?.minScore, 1_008_500)
  assert.equal(rows[2]?.chartConstant, 14.5)
  assert.equal(rows[2]?.isBase, true)
  assert.equal(rows[2]?.minScore, 1_007_500)
  assert.equal(rows[2]?.scoreRank, 'SSS')
})

test('calculateFrameInsertionPreview は枠入り時の順位と総合レート上昇量を正しく算出すること', () => {
  // Given: ベスト枠30曲はすべて16.00、新曲枠20曲はすべて15.00
  const best = Array.from({ length: 30 }, (_, index) => createMockRecord(16.0, index))
  const newFrame = Array.from({ length: 20 }, (_, index) => createMockRecord(15.0, index + 30))

  // When: 単曲レート 16.50 を試算
  const preview = calculateFrameInsertionPreview(16.5, { best, new: newFrame })

  // Then
  assert.equal(preview.currentOverallRating, 15.6)
  assert.equal(preview.best.entersFrame, true)
  assert.equal(preview.best.rank, 1)
  assert.equal(preview.best.currentFloor, 16.0)
  assert.equal(preview.best.floorDiff, 0.5)
  assert.equal(preview.best.overallRatingDelta, 0.01)

  assert.equal(preview.new.entersFrame, true)
  assert.equal(preview.new.rank, 1)
  assert.equal(preview.new.currentFloor, 15.0)
  assert.equal(preview.new.floorDiff, 1.5)
  assert.equal(preview.new.overallRatingDelta, 0.03)
})

test('calculateFrameInsertionPreview は枠下限以下の単曲レートを枠外として判定すること', () => {
  // Given
  const best = Array.from({ length: 30 }, (_, index) => createMockRecord(16.5, index))
  const newFrame = Array.from({ length: 20 }, (_, index) => createMockRecord(16.2, index + 30))

  // When
  const preview = calculateFrameInsertionPreview(16.2, { best, new: newFrame })

  // Then
  assert.equal(preview.best.entersFrame, false)
  assert.equal(preview.best.rank, null)
  assert.equal(preview.best.overallRatingDelta, 0)
  assert.equal(preview.new.entersFrame, false)
  assert.equal(preview.new.rank, null)
  assert.equal(preview.new.overallRatingDelta, 0)
})

test('calculateFrameInsertionPreview は浮動小数点誤差の影響を受けずに総合レートを切り捨て算出すること', () => {
  // Given: 50枠合計が 10010 (0.01単位) => 厳密値 2.0020 になる境界ケース
  const best = [
    createMockRecord(10.1, 0),
    ...Array.from({ length: 29 }, (_, index) => createMockRecord(2.0, index + 1)),
  ]
  const newFrame = Array.from({ length: 20 }, (_, index) => createMockRecord(1.6, index + 30))

  // When
  const preview = calculateFrameInsertionPreview(10.1, { best, new: newFrame })

  // Then
  assert.equal(preview.currentOverallRating, 2.002)
})

test('総合レート・ベスト枠平均・新曲枠平均の相互計算が一致すること', () => {
  // Given
  const bestAverage = 16.5
  const newAverage = 16.0

  // When
  const overall = calculateOverallFromFrames(bestAverage, newAverage)
  const solvedBest = calculateBestAverageFromOverall(overall, newAverage)
  const solvedNew = calculateNewAverageFromOverall(overall, bestAverage)

  // Then
  assert.equal(overall, 16.3)
  assert.ok(Math.abs(solvedBest - bestAverage) < 1e-9)
  assert.ok(Math.abs(solvedNew - newAverage) < 1e-9)
})

test('solveFrameRatingField は残り2項目から算出対象を求めること', () => {
  // Given: ベスト枠平均16.5、新曲枠平均16.0、総合16.3の組み合わせ。
  const values = { overall: 16.3, best: 16.5, new: 16.0 }

  // When: 各項目を算出対象にして求める。
  const overall = solveFrameRatingField('overall', { ...values, overall: undefined }, 20)
  const best = solveFrameRatingField('best', { ...values, best: undefined }, 20)
  const newAverage = solveFrameRatingField('new', { ...values, new: undefined }, 20)

  // Then: 元の値と一致する。
  assert.ok(overall !== null && Math.abs(overall - 16.3) < 1e-9)
  assert.ok(best !== null && Math.abs(best - 16.5) < 1e-9)
  assert.ok(newAverage !== null && Math.abs(newAverage - 16.0) < 1e-9)
})

for (const { name, solvedField, values } of [
  {
    name: '総合レート算出時に新曲枠平均が未入力',
    solvedField: 'overall',
    values: { overall: 16.3, best: 16.5, new: undefined },
  },
  {
    name: 'ベスト枠平均算出時に総合レートが未入力',
    solvedField: 'best',
    values: { overall: undefined, best: 16.5, new: 16.0 },
  },
  {
    name: '新曲枠平均算出時にベスト枠平均が未入力',
    solvedField: 'new',
    values: { overall: 16.3, best: undefined, new: 16.0 },
  },
] as const) {
  test(`solveFrameRatingField は${name}の場合に null を返すこと`, () => {
    // Given: 算出に必要な入力の一部が空。

    // When
    const result = solveFrameRatingField(solvedField, values, 20)

    // Then: 古い値を残さないよう、算出不能を示す null になる。
    assert.equal(result, null)
  })
}

test('solveFrameRatingField は逆算値が上限を超える場合に null を返すこと', () => {
  // Given: 総合18.0000・ベスト枠平均10.0000では新曲枠平均が30.0000必要になる。
  const values = { overall: 18, best: 10, new: undefined }

  // When
  const result = solveFrameRatingField('new', values, 20)

  // Then: 入力上限20を超えるため算出不能とする。
  assert.equal(result, null)
})

test('solveFrameRatingField は逆算値が0未満の場合に null を返すこと', () => {
  // Given: 総合5.0000・新曲枠平均20.0000ではベスト枠平均が負になる。
  const values = { overall: 5, best: undefined, new: 20 }

  // When
  const result = solveFrameRatingField('best', values, 20)

  // Then
  assert.equal(result, null)
})

test('solveFrameRatingField は逆算値が上限ちょうどの場合は算出値を返すこと', () => {
  // Given: 総合20.0000・ベスト枠平均20.0000では新曲枠平均も20.0000になる。
  const values = { overall: 20, best: 20, new: undefined }

  // When
  const result = solveFrameRatingField('new', values, 20)

  // Then
  assert.equal(result, 20)
})

test('solveFrameRatingField は浮動小数点誤差を丸めて上限・下限ちょうどの値を返すこと', () => {
  // Given: 数学的には新曲枠平均20・ベスト枠平均0・新曲枠平均20になるが、浮動小数点誤差が出る組み合わせ。
  const upperBound = { overall: 19.1, best: 18.5, new: undefined }
  const lowerBound = { overall: 0.0014, best: undefined, new: 0.0035 }
  const truncated = { overall: 19.4, best: 19, new: undefined }

  // When
  const upperResult = solveFrameRatingField('new', upperBound, 20)
  const lowerResult = solveFrameRatingField('best', lowerBound, 20)
  const truncatedResult = solveFrameRatingField('new', truncated, 20)

  // Then: 小数点以下4桁へ丸めた値として扱われる。
  assert.equal(upperResult, 20)
  assert.equal(lowerResult, 0)
  assert.equal(truncatedResult, 20)
})

test('calculateTargetRatingPlan は配分比率に応じた各枠の必要平均と増加量を算出すること', () => {
  // Given: 現在 総合16.00 (B=16.00, N=16.00) -> 目標 総合16.10 (50枠合計で +5.00 必要)
  // ベスト枠 60% (+3.00 -> 平均 +0.10), 新曲枠 40% (+2.00 -> 平均 +0.10)
  const plan = calculateTargetRatingPlan({
    currentBestAverage: 16.0,
    currentNewAverage: 16.0,
    targetOverallRating: 16.1,
    bestWeightPercent: 60,
  })

  // Then
  assert.ok(Math.abs(plan.overallDelta - 0.1) < 1e-9)
  assert.ok(Math.abs(plan.bestTotalDelta - 3.0) < 1e-9)
  assert.ok(Math.abs(plan.bestAverageDelta - 0.1) < 1e-9)
  assert.ok(Math.abs(plan.newTotalDelta - 2.0) < 1e-9)
  assert.ok(Math.abs(plan.newAverageDelta - 0.1) < 1e-9)
  assert.equal(plan.isReachable, true)
})
