import assert from 'node:assert/strict'
import test from 'node:test'
import type { MasterDataDTO, PlayerRecordDTO, SongDTO } from '../../../types/api'
import { calculateGoalOverPowerChartMax, calculateGoalOverPowerTotals } from './goalOverPower'

const MASTER_DATA: MasterDataDTO = {
  genres: [{ id: 1, name: 'POPS', short_name: 'POPS' }],
  difficulties: [
    { id: 1, name: 'BASIC' },
    { id: 2, name: 'ADVANCED' },
    { id: 3, name: 'EXPERT' },
    { id: 4, name: 'MASTER' },
    { id: 5, name: 'ULTIMA' },
  ],
  versions: [],
  name_folders: [],
  account_types: [],
  rating_bands: [],
  achievement_types: [],
  possessions: [],
}

/**
 * OVER POWER目標テスト用のプレイヤーレコードを作る。
 *
 * @param overrides - テストごとに差し替えるレコード項目。
 * @returns 集計に使うプレイヤーレコード。
 */
const createRecord = (overrides: Partial<PlayerRecordDTO>): PlayerRecordDTO => ({
  is_played: true,
  is_op_target: false,
  updated_at: null,
  id: 'song-1',
  difficulty: 'MASTER',
  title: 'Song',
  artist: 'Artist',
  const: 14.5,
  is_const_unknown: false,
  score: 1000000,
  rating: 16,
  overpower: 10,
  justice_count: null,
  overpower_percent: 50,
  img: '',
  clear_lamp: null,
  combo_lamp: null,
  full_chain: null,
  slot: null,
  ...overrides,
})

/**
 * OVER POWER目標テスト用の楽曲を作る。
 *
 * @param overrides - テストごとに差し替える楽曲項目。
 * @returns 集計に使う楽曲。
 */
const createSong = (overrides: Partial<SongDTO>): SongDTO => ({
  id: 'song-1',
  title: 'Song',
  reading: null,
  name_folder_code: 'NUMBER',
  genre: 'POPS',
  artist: 'Artist',
  release: '2024-01-01',
  bpm: 180,
  jacket: null,
  charts: {
    MASTER: { const: 14.5, notes: 400, is_const_unknown: false },
  },
  maxop: 87.5,
  is_maxop_unknown: false,
  op_target_difficulty: 'MASTER',
  is_new: false,
  unlock_required: false,
  ...overrides,
})

test('通常条件では各譜面の定数から最大OVER POWER合計を算出する', () => {
  // Given
  const records = [createRecord({ const: 14.5 }), createRecord({ id: 'song-2', const: 13 })]
  const songs = [
    createSong({
      id: 'song-1',
      charts: { MASTER: { const: 14.5, notes: 400, is_const_unknown: false } },
    }),
    createSong({
      id: 'song-2',
      charts: { MASTER: { const: 13, notes: 300, is_const_unknown: false } },
      maxop: 80,
      op_target_difficulty: 'MASTER',
    }),
  ]

  // When
  const result = calculateGoalOverPowerChartMax(records, songs, {}, [], MASTER_DATA)

  // Then
  assert.equal(result, 167.5)
})

test('OP対象条件では同一曲を重複せず楽曲マスタの最大OVER POWERで合計する', () => {
  // Given
  const records = [createRecord({ difficulty: 'MASTER' }), createRecord({ difficulty: 'ULTIMA' })]
  const songs = [
    createSong({
      maxop: 95,
      op_target_difficulty: 'ULTIMA',
      charts: {
        MASTER: { const: 14.5, notes: 400, is_const_unknown: false },
        ULTIMA: { const: 16, notes: 500, is_const_unknown: false },
      },
    }),
  ]

  // When
  const result = calculateGoalOverPowerChartMax(
    records,
    songs,
    { chart_target: 'OP_TARGET' },
    [],
    MASTER_DATA
  )

  // Then
  assert.equal(result, 95)
})

test('難易度指定のOP目標は選択した譜面自身の理論値未判明フラグを使う', () => {
  // Given: MASTERは既知、ULTIMAは未判明。
  const songs = [
    createSong({
      maxop: 95,
      is_maxop_unknown: true,
      op_target_difficulty: 'ULTIMA',
      charts: {
        MASTER: { const: 14, notes: 400, is_const_unknown: false },
        ULTIMA: { const: 16, notes: 500, is_const_unknown: true },
      },
    }),
  ]
  const records = [
    createRecord({ difficulty: 'MASTER', const: 14, overpower: 85 }),
    createRecord({ difficulty: 'ULTIMA', const: 16, overpower: 60 }),
  ]

  // When: 個別の難易度で集計する。
  const calculate = (diff: number) =>
    calculateGoalOverPowerTotals({
      records,
      songs,
      versions: [],
      masterData: MASTER_DATA,
      attributes: { diff: [diff] },
    })

  // Then
  assert.equal(calculate(4).max, 85)
  assert.equal(calculate(4).hasUnknownMaxOp, false)
  assert.equal(calculate(5).max, 95)
  assert.equal(calculate(5).hasUnknownMaxOp, true)
})

test('OP対象条件では楽曲の理論OVER POWER未判明を引き継ぐ', () => {
  // Given: 楽曲単位の理論OVER POWERが未判明。
  const records = [createRecord({ difficulty: 'MASTER', overpower: 80 })]
  const songs = [createSong({ is_maxop_unknown: true })]

  // When
  const result = calculateGoalOverPowerTotals({
    records,
    songs,
    versions: [],
    masterData: MASTER_DATA,
    attributes: { chart_target: 'OP_TARGET' },
  })

  // Then: 目標側で理論値未判明として扱う。
  assert.equal(result.max, 87.5)
  assert.equal(result.hasUnknownMaxOp, true)
})

test('ULTIMA未解禁で同じ定数の未判明譜面を除外した場合は残譜面を既知として扱う', () => {
  // Given: MASTERは既知、ULTIMAは同じ定数だが未判明で未解禁。
  const records = [createRecord({ difficulty: 'MASTER', overpower: 80 })]
  const songs = [
    createSong({
      maxop: 87.5,
      is_maxop_unknown: true,
      op_target_difficulty: 'MASTER',
      charts: {
        MASTER: { const: 14.5, notes: 400, is_const_unknown: false },
        ULTIMA: { const: 14.5, notes: 500, is_const_unknown: true },
      },
    }),
  ]

  // When
  const result = calculateGoalOverPowerTotals({
    records,
    songs,
    versions: [],
    masterData: MASTER_DATA,
    attributes: { chart_target: 'OP_TARGET' },
    lockedSongs: [{ id: 'song-1', is_ultima: true }],
  })

  // Then: 未解禁で除外したULTIMAの不明状態を残譜面へ持ち込まない。
  assert.equal(result.max, 87.5)
  assert.equal(result.hasUnknownMaxOp, false)
})

test('理論値対象より低いMASTERの定数未判明も楽曲単位のOPでは未判明にする', () => {
  // Given: MASTERは低い定数で未判明、理論値対象のULTIMAは既知。
  const records = [createRecord({ difficulty: 'ULTIMA', overpower: 90 })]
  const songs = [
    createSong({
      maxop: 90,
      is_maxop_unknown: true,
      op_target_difficulty: 'ULTIMA',
      charts: {
        MASTER: { const: 14, notes: 400, is_const_unknown: true },
        ULTIMA: { const: 15, notes: 500, is_const_unknown: false },
      },
    }),
  ]

  // When
  const result = calculateGoalOverPowerTotals({
    records,
    songs,
    versions: [],
    masterData: MASTER_DATA,
    attributes: { chart_target: 'OP_TARGET' },
  })

  // Then: 楽曲単位の理論値はAPIの未判明フラグを引き継ぐ。
  assert.equal(result.max, 90)
  assert.equal(result.hasUnknownMaxOp, true)
})

test('通常未解禁曲はOVER POWER目標の現在値と理論値から除外する', () => {
  // Given
  const records = [
    createRecord({ id: 'locked', overpower: 85, is_op_target: true }),
    createRecord({ id: 'available', overpower: 70, const: 13, is_op_target: true }),
  ]
  const songs = [
    createSong({ id: 'locked', maxop: 87.5 }),
    createSong({
      id: 'available',
      charts: { MASTER: { const: 13, notes: 300, is_const_unknown: false } },
      maxop: 80,
    }),
  ]

  // When
  const result = calculateGoalOverPowerTotals({
    records,
    songs,
    versions: [],
    masterData: MASTER_DATA,
    attributes: { chart_target: 'OP_TARGET' },
    lockedSongs: [{ id: 'locked', is_ultima: false }],
  })

  // Then
  assert.equal(result.current, 70)
  assert.equal(result.max, 80)
})

test('ULTIMA未解禁はULTIMA譜面だけを除外し理論値を残譜面へ落とす', () => {
  // Given
  const records = [
    createRecord({
      id: 'song-a',
      difficulty: 'MASTER',
      overpower: 80,
      const: 14,
      is_op_target: true,
    }),
    createRecord({
      id: 'song-a',
      difficulty: 'ULTIMA',
      overpower: 92,
      const: 16,
      is_op_target: false,
    }),
  ]
  const songs = [
    createSong({
      id: 'song-a',
      maxop: 95,
      op_target_difficulty: 'ULTIMA',
      charts: {
        MASTER: { const: 14, notes: 400, is_const_unknown: false },
        ULTIMA: { const: 16, notes: 500, is_const_unknown: false },
      },
    }),
  ]

  // When
  const result = calculateGoalOverPowerTotals({
    records,
    songs,
    versions: [],
    masterData: MASTER_DATA,
    attributes: { chart_target: 'OP_TARGET' },
    lockedSongs: [{ id: 'song-a', is_ultima: true }],
  })

  // Then
  assert.equal(result.current, 80)
  assert.equal(result.max, 85)
})

test('MASTER指定の目標ではULTIMA未解禁でもMASTER譜面の理論値を維持する', () => {
  // Given
  const records = [
    createRecord({ difficulty: 'MASTER', overpower: 80, const: 14 }),
    createRecord({ difficulty: 'ULTIMA', overpower: 92, const: 16 }),
  ]
  const songs = [
    createSong({
      maxop: 95,
      op_target_difficulty: 'ULTIMA',
      charts: {
        MASTER: { const: 14, notes: 400, is_const_unknown: false },
        ULTIMA: { const: 16, notes: 500, is_const_unknown: false },
      },
    }),
  ]

  // When
  const result = calculateGoalOverPowerTotals({
    records,
    songs,
    versions: [],
    masterData: MASTER_DATA,
    attributes: { diff: [4] },
    lockedSongs: [{ id: 'song-1', is_ultima: true }],
  })

  // Then
  assert.equal(result.current, 80)
  assert.equal(result.max, 85)
})

test('ULTIMA未解禁で理論OP対象が残譜面へ落ちた曲は定数条件から外れる', () => {
  // Given
  const records = [
    createRecord({ difficulty: 'MASTER', overpower: 80, const: 14, is_op_target: true }),
    createRecord({ difficulty: 'ULTIMA', overpower: 92, const: 16, is_op_target: false }),
  ]
  const songs = [
    createSong({
      maxop: 95,
      op_target_difficulty: 'ULTIMA',
      charts: {
        MASTER: { const: 14, notes: 400, is_const_unknown: false },
        ULTIMA: { const: 16, notes: 500, is_const_unknown: false },
      },
    }),
  ]

  // When
  const result = calculateGoalOverPowerTotals({
    records,
    songs,
    versions: [],
    masterData: MASTER_DATA,
    attributes: { chart_target: 'OP_TARGET', const: { min: 15 } },
    lockedSongs: [{ id: 'song-1', is_ultima: true }],
  })

  // Then
  assert.equal(result.current, 0)
  assert.equal(result.max, 0)
})

test('OP対象条件では理論対象難易度の定数で絞り込む', () => {
  // Given
  const records = [createRecord({ difficulty: 'MASTER' }), createRecord({ difficulty: 'ULTIMA' })]
  const songs = [
    createSong({
      maxop: 95,
      op_target_difficulty: 'ULTIMA',
      charts: {
        MASTER: { const: 14, notes: 400, is_const_unknown: false },
        ULTIMA: { const: 16, notes: 500, is_const_unknown: false },
      },
    }),
  ]

  // When
  const result = calculateGoalOverPowerChartMax(
    records,
    songs,
    { chart_target: 'OP_TARGET', const: { min: 15 } },
    [],
    MASTER_DATA
  )

  // Then
  assert.equal(result, 95)
})

test('下限を超える定数の譜面は合計に含める', () => {
  // Given
  const records = [createRecord({})]
  const songs = [createSong({})]

  // When
  const result = calculateGoalOverPowerChartMax(
    records,
    songs,
    { const: { min: 14 } },
    [],
    MASTER_DATA
  )

  // Then
  assert.equal(result, 87.5)
})

test('下限と等しい定数の譜面は合計に含める', () => {
  // Given
  const records = [createRecord({})]
  const songs = [createSong({})]

  // When
  const result = calculateGoalOverPowerChartMax(
    records,
    songs,
    { const: { min: 14.5 } },
    [],
    MASTER_DATA
  )

  // Then
  assert.equal(result, 87.5)
})

test('上限を超える定数の譜面は合計から除外する', () => {
  // Given
  const records = [createRecord({})]
  const songs = [createSong({})]

  // When
  const result = calculateGoalOverPowerChartMax(
    records,
    songs,
    { const: { max: 14 } },
    [],
    MASTER_DATA
  )

  // Then
  assert.equal(result, 0)
})

test('上限を下回る定数の譜面は合計に含める', () => {
  // Given
  const records = [createRecord({})]
  const songs = [createSong({})]

  // When
  const result = calculateGoalOverPowerChartMax(
    records,
    songs,
    { const: { max: 15 } },
    [],
    MASTER_DATA
  )

  // Then
  assert.equal(result, 87.5)
})

test('上限と等しい定数の譜面は合計に含める', () => {
  // Given
  const records = [createRecord({})]
  const songs = [createSong({})]

  // When
  const result = calculateGoalOverPowerChartMax(
    records,
    songs,
    { const: { max: 14.5 } },
    [],
    MASTER_DATA
  )

  // Then
  assert.equal(result, 87.5)
})

test('対象外ジャンルの楽曲は合計から除外する', () => {
  // Given
  const records = [createRecord({})]
  const songs = [createSong({ genre: 'ANIME' })]

  // When
  const result = calculateGoalOverPowerChartMax(records, songs, { genre: [1] }, [], MASTER_DATA)

  // Then
  assert.equal(result, 0)
})

test('対象外バージョンの楽曲は合計から除外する', () => {
  // Given
  const records = [createRecord({})]
  const songs = [createSong({ release: '2024-06-01' })]
  const versions = [
    { id: 1, name: 'V1', short_name: 'V1', released_at: '2020-01-01T00:00:00Z' },
    { id: 2, name: 'V2', short_name: 'V2', released_at: '2024-01-01T00:00:00Z' },
  ]

  // When
  const result = calculateGoalOverPowerChartMax(records, songs, { ver: [1] }, versions, MASTER_DATA)

  // Then
  assert.equal(result, 0)
})
