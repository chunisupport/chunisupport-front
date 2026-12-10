import assert from 'node:assert/strict'
import test from 'node:test'
import type {
  PlayerDataNullableNumberDiff,
  PlayerDataNumberDiff,
  PlayerDataStatistics,
  PlayerDataStatisticsGroup,
} from '../../types/api'
import {
  createDefaultRegisterScoreStatisticRowVisibility,
  createDefaultRegisterScoreTotalHighScoreRowVisibility,
  getRegisterScoreStatisticDisplayDelta,
  hasRegisterScoreStatisticRowUpdate,
  toRegisterScoreStatisticRows,
} from './registerScoreStatistics'

/** 差分がない数値集計 */
const ZERO_DIFF: PlayerDataNumberDiff = { before: 10, after: 10, delta: 0 }

/**
 * 指定した集計項目だけに差分を持つ統計グループを生成する。
 *
 * @param overrides - TOTAL HIGH SCOREとレコード統計へ上書きする差分値。
 * @returns テスト用の統計グループ。
 */
const createStatisticsGroup = (
  overrides: {
    totalHighScore?: PlayerDataNumberDiff
    recordStatistics?: Partial<PlayerDataStatisticsGroup['record_statistics']>
  } = {}
): PlayerDataStatisticsGroup => ({
  total_high_score: overrides.totalHighScore ?? ZERO_DIFF,
  record_statistics: {
    aj: ZERO_DIFF,
    fc: ZERO_DIFF,
    clr: ZERO_DIFF,
    fch: ZERO_DIFF,
    max: ZERO_DIFF,
    sss_plus: ZERO_DIFF,
    sss: ZERO_DIFF,
    ss_plus: ZERO_DIFF,
    ss: ZERO_DIFF,
    s_plus: ZERO_DIFF,
    s: ZERO_DIFF,
    fch_platinum: ZERO_DIFF,
    fch_rainbow: ZERO_DIFF,
    hard: ZERO_DIFF,
    brave: ZERO_DIFF,
    absolute: ZERO_DIFF,
    catastrophy: ZERO_DIFF,
    ...overrides.recordStatistics,
  },
})

/**
 * 難易度別の差分を指定したテスト用統計を生成する。
 *
 * @param groups - 全体および難易度別に上書きする統計グループ。
 * @returns テスト用のプレイヤー統計。
 */
const createStatistics = (
  groups: Partial<{
    overall: PlayerDataStatisticsGroup
    basic: PlayerDataStatisticsGroup
    advanced: PlayerDataStatisticsGroup
    expert: PlayerDataStatisticsGroup
    master: PlayerDataStatisticsGroup
    ultima: PlayerDataStatisticsGroup
    worldsend: PlayerDataStatisticsGroup
  }> = {}
): PlayerDataStatistics => ({
  overall: groups.overall ?? createStatisticsGroup(),
  by_difficulty: {
    BASIC: groups.basic ?? createStatisticsGroup(),
    ADVANCED: groups.advanced ?? createStatisticsGroup(),
    EXPERT: groups.expert ?? createStatisticsGroup(),
    MASTER: groups.master ?? createStatisticsGroup(),
    ULTIMA: groups.ultima ?? createStatisticsGroup(),
    WE: groups.worldsend ?? createStatisticsGroup(),
  },
})

test('RECORD STATISTICSは差分がある行だけをデフォルト表示にすること', () => {
  // Given: ALL、BASIC、MASTERの表示対象列に差分がある。
  const positiveDiff: PlayerDataNumberDiff = { before: 10, after: 11, delta: 1 }
  const statistics = createStatistics({
    overall: createStatisticsGroup({ recordStatistics: { aj: positiveDiff } }),
    basic: createStatisticsGroup({ recordStatistics: { fc: positiveDiff } }),
    master: createStatisticsGroup({ recordStatistics: { sss_plus: positiveDiff } }),
  })

  // When: 行ごとの初期表示状態を生成する。
  const result = createDefaultRegisterScoreStatisticRowVisibility(statistics)

  // Then: 差分がある3行だけが表示対象になる。
  assert.deepEqual(result, {
    ALL: true,
    BASIC: true,
    ADVANCED: false,
    EXPERT: false,
    MASTER: true,
    ULTIMA: false,
    WE: false,
  })
})

test('LAMP表のCLR列の差分も行の更新として扱うこと', () => {
  // Given: BASICのCLRだけに差分がある。
  const positiveDiff: PlayerDataNumberDiff = { before: 10, after: 11, delta: 1 }
  const statistics = createStatistics({
    basic: createStatisticsGroup({ recordStatistics: { clr: positiveDiff } }),
  })
  const basicRow = toRegisterScoreStatisticRows(statistics).find((row) => row.key === 'BASIC')

  // When: BASIC行に表示対象の更新があるか判定する。
  const result = basicRow ? hasRegisterScoreStatisticRowUpdate(basicRow) : false

  // Then: CLR列に差分が載り、更新行として扱われる。
  assert.deepEqual(basicRow?.values.CLR, positiveDiff)
  assert.equal(result, true)
})

test('FULL CHAIN GOLD以上の件数の差分はFCH-G列として行の更新に含めること', () => {
  // Given: BASICのFCHだけに差分がある。
  const positiveDiff: PlayerDataNumberDiff = { before: 2, after: 3, delta: 1 }
  const statistics = createStatistics({
    basic: createStatisticsGroup({ recordStatistics: { fch: positiveDiff } }),
  })
  const basicRow = toRegisterScoreStatisticRows(statistics).find((row) => row.key === 'BASIC')

  // When: BASIC行に表示対象の更新があるか判定する。
  const result = basicRow ? hasRegisterScoreStatisticRowUpdate(basicRow) : false

  // Then: FCH-G列に差分が載り、更新行として扱われる。
  assert.deepEqual(basicRow?.values['FCH-G'], positiveDiff)
  assert.equal(result, true)
})

test('FULL CHAINとクリアランプのランプ別件数をLAMP表の各列へ割り当てること', () => {
  // Given: ランプ別件数がそれぞれ異なる全体統計。
  const diffOf = (after: number): PlayerDataNumberDiff => ({ before: after, after, delta: 0 })
  const statistics = createStatistics({
    overall: createStatisticsGroup({
      recordStatistics: {
        fch_rainbow: diffOf(1),
        fch_platinum: diffOf(2),
        catastrophy: diffOf(3),
        absolute: diffOf(4),
        brave: diffOf(5),
        hard: diffOf(6),
      },
    }),
  })

  // When: 表示用の行へ変換する。
  const overallRow = toRegisterScoreStatisticRows(statistics)[0]

  // Then: 強いランプから順に並ぶ各列へ件数が載る。
  assert.deepEqual(overallRow?.values['FCH-R'], diffOf(1))
  assert.deepEqual(overallRow?.values['FCH-P'], diffOf(2))
  assert.deepEqual(overallRow?.values.CTS, diffOf(3))
  assert.deepEqual(overallRow?.values.ABS, diffOf(4))
  assert.deepEqual(overallRow?.values.BRV, diffOf(5))
  assert.deepEqual(overallRow?.values.HRD, diffOf(6))
})

test('旧形式で件数がないランプ別件数は増減があっても行の更新として扱わないこと', () => {
  // Given: 登録前後の件数を復元できず、増減だけがあるHARD列。
  const legacyDiff: PlayerDataNullableNumberDiff = { before: null, after: null, delta: 1 }
  const statistics = createStatistics({
    master: createStatisticsGroup({ recordStatistics: { hard: legacyDiff } }),
  })
  const masterRow = toRegisterScoreStatisticRows(statistics).find((row) => row.key === 'MASTER')

  // When: MASTER行に表示対象の更新があるか判定する。
  const result = masterRow ? hasRegisterScoreStatisticRowUpdate(masterRow) : true

  // Then: 増減は表示しないため、更新行として扱われない。
  assert.equal(result, false)
})

test('集計値の増減は件数があり増減が0でない場合だけ表示対象にすること', () => {
  // Given / When / Then
  assert.equal(getRegisterScoreStatisticDisplayDelta({ before: 1, after: 3, delta: 2 }), 2)
  assert.equal(getRegisterScoreStatisticDisplayDelta({ before: 3, after: 1, delta: -2 }), -2)
  assert.equal(getRegisterScoreStatisticDisplayDelta({ before: 3, after: 3, delta: 0 }), null)
  assert.equal(
    getRegisterScoreStatisticDisplayDelta({ before: null, after: null, delta: 34 }),
    null
  )
  assert.equal(
    getRegisterScoreStatisticDisplayDelta({ before: null, after: null, delta: null }),
    null
  )
})

test('旧形式で増減も計算できないランプ別件数だけでは行の更新として扱わないこと', () => {
  // Given: 増減も計算できないランプ別件数だけを持つMASTER行。
  const unknownDiff: PlayerDataNullableNumberDiff = { before: null, after: null, delta: null }
  const statistics = createStatistics({
    master: createStatisticsGroup({
      recordStatistics: {
        fch_platinum: unknownDiff,
        fch_rainbow: unknownDiff,
        hard: unknownDiff,
        brave: unknownDiff,
        absolute: unknownDiff,
        catastrophy: unknownDiff,
      },
    }),
  })
  const masterRow = toRegisterScoreStatisticRows(statistics).find((row) => row.key === 'MASTER')

  // When: MASTER行に表示対象の更新があるか判定する。
  const result = masterRow ? hasRegisterScoreStatisticRowUpdate(masterRow) : true

  // Then: 更新行として扱われない。
  assert.equal(result, false)
})

test('TOTAL HIGH SCOREは差分がある行だけをデフォルト表示にすること', () => {
  // Given: ALL、ADVANCED、ULTIMA、WORLD'S ENDのTOTAL HIGH SCOREに差分がある。
  const positiveDiff: PlayerDataNumberDiff = { before: 10, after: 11, delta: 1 }
  const statistics = createStatistics({
    overall: createStatisticsGroup({ totalHighScore: positiveDiff }),
    advanced: createStatisticsGroup({ totalHighScore: positiveDiff }),
    ultima: createStatisticsGroup({ totalHighScore: positiveDiff }),
    worldsend: createStatisticsGroup({ totalHighScore: positiveDiff }),
  })

  // When: 行ごとの初期表示状態を生成する。
  const result = createDefaultRegisterScoreTotalHighScoreRowVisibility(statistics)

  // Then: 差分がある3行だけが表示対象になる。
  assert.deepEqual(result, {
    ALL: true,
    BASIC: false,
    ADVANCED: true,
    EXPERT: false,
    MASTER: false,
    ULTIMA: true,
    WE: true,
  })
})
