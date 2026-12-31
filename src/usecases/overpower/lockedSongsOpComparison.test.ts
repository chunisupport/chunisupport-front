import assert from 'node:assert/strict'
import test from 'node:test'

import type { PlayerRecordDTO, SongDTO, VersionSummaryDTO } from '../../types/api'
import {
  buildLockedSongsOpComparison,
  formatLockedSongsOverPowerDelta,
  formatLockedSongsOverPowerPercentDelta,
  formatOfficialOverPowerDisplay,
  getLockedSongsOpComparisonDeltaDirection,
  matchesOfficialOverPowerDisplay,
} from './lockedSongsOpComparison'

const versions: VersionSummaryDTO[] = [
  { name: 'CHUNITHM VERSE', short_name: 'VRS', released_at: '2024-12-12' },
]

/**
 * 照合テストで使う楽曲DTOを生成する。
 *
 * @param overrides - 上書きする楽曲DTOの一部。楽曲IDは必須。
 * @returns 既定値を補完した楽曲DTO。
 */
const createSong = (overrides: Partial<SongDTO> & Pick<SongDTO, 'id'>): SongDTO => ({
  id: overrides.id,
  title: overrides.title ?? overrides.id,
  reading: overrides.reading ?? null,
  name_folder_code: 'NUMBER',
  artist: overrides.artist ?? 'artist',
  genre: overrides.genre ?? 'POPS',
  bpm: overrides.bpm ?? null,
  release: overrides.release === undefined ? '2024-12-12' : overrides.release,
  jacket: overrides.jacket ?? null,
  maxop: overrides.maxop ?? 90,
  is_maxop_unknown: overrides.is_maxop_unknown ?? false,
  op_target_difficulty: overrides.op_target_difficulty ?? 'MASTER',
  is_new: overrides.is_new ?? false,
  unlock_required: overrides.unlock_required ?? false,
  charts: overrides.charts ?? {
    MASTER: {
      const: 15,
      is_const_unknown: false,
      notes: null,
    },
  },
})

/**
 * 照合テストで使うプレイヤーレコードDTOを生成する。
 *
 * @param overrides - 上書きするプレイヤーレコードDTOの一部。楽曲IDは必須。
 * @returns 既定値を補完したプレイヤーレコードDTO。
 */
const createRecord = (
  overrides: Partial<PlayerRecordDTO> & Pick<PlayerRecordDTO, 'id'>
): PlayerRecordDTO => ({
  is_played: overrides.is_played ?? true,
  is_op_target: overrides.is_op_target ?? true,
  updated_at: overrides.updated_at ?? null,
  difficulty: overrides.difficulty ?? 'MASTER',
  id: overrides.id,
  title: overrides.title ?? overrides.id,
  artist: overrides.artist ?? 'artist',
  const: overrides.const ?? 15,
  is_const_unknown: overrides.is_const_unknown ?? false,
  score: overrides.score ?? 1_010_000,
  rating: overrides.rating ?? 17,
  overpower: overrides.overpower ?? 90,
  justice_count: overrides.justice_count ?? null,
  overpower_percent: overrides.overpower_percent ?? 100,
  img: overrides.img ?? '',
  clear_lamp: overrides.clear_lamp ?? 'CLEAR',
  combo_lamp: overrides.combo_lamp ?? null,
  full_chain: overrides.full_chain ?? null,
  slot: overrides.slot ?? null,
})

test('公式表示は小数第2位へ切り捨てて整形すること', () => {
  // Given
  const value = 96120.129

  // When
  const result = formatOfficialOverPowerDisplay(value)

  // Then
  assert.equal(result, '96120.12')
})

test('小数第2位へ切り捨てた表示が同じなら公式値と一致すること', () => {
  // Given
  const calculated = 90.129
  const official = 90.12

  // When
  const result = matchesOfficialOverPowerDisplay(calculated, official)

  // Then
  assert.equal(result, true)
})

test('表示上のOP差分方向を判定できること', () => {
  assert.equal(getLockedSongsOpComparisonDeltaDirection(90.13, 90.12), 'higher')
  assert.equal(getLockedSongsOpComparisonDeltaDirection(90.11, 90.12), 'lower')
  assert.equal(getLockedSongsOpComparisonDeltaDirection(90.129, 90.12), null)
})

test('計算OPが公式OPより大きいときの差を符号付きで整形すること', () => {
  // Given
  const calculated = 100.5
  const official = 90

  // When
  const result = formatLockedSongsOverPowerDelta(calculated, official)

  // Then
  assert.equal(result, '+10.500')
})

test('計算OPが公式OPより小さいときの差を符号付きで整形すること', () => {
  // Given
  const calculated = 88.5
  const official = 90.12

  // When
  const result = formatLockedSongsOverPowerDelta(calculated, official)

  // Then
  assert.equal(result, '-1.620')
})

test('計算OPと公式OPが等しいとき差分符号を付けずに整形すること', () => {
  // Given
  const calculated = 90
  const official = 90

  // When
  const result = formatLockedSongsOverPowerDelta(calculated, official)

  // Then
  assert.equal(result, '0.000')
})

test('計算OP%と公式OP%が等しいとき差分符号を付けずに整形すること', () => {
  // Given
  const calculated = 76.26
  const official = 76.26

  // When
  const result = formatLockedSongsOverPowerPercentDelta(calculated, official)

  // Then
  assert.equal(result, '0.00000%')
})

test('計算OP%が公式OP%より大きいときの差を符号付きで整形すること', () => {
  // Given
  const calculated = 76.26412
  const official = 76.26

  // When
  const result = formatLockedSongsOverPowerPercentDelta(calculated, official)

  // Then
  assert.equal(result, '+0.00412%')
})

test('小数第2位へ切り捨てた表示が違うなら公式値と一致しないこと', () => {
  // Given
  const calculated = 90.13
  const official = 90.12

  // When
  const result = matchesOfficialOverPowerDisplay(calculated, official)

  // Then
  assert.equal(result, false)
})

test('未解禁なしの計算値が公式値と一致する場合はmatchedになること', () => {
  // Given
  const songs = [createSong({ id: 'song-a', maxop: 90 })]
  const records = [createRecord({ id: 'song-a', overpower: 85 })]

  // When
  const result = buildLockedSongsOpComparison({
    songs,
    records,
    versions,
    lockedSongs: [],
    officialOverPower: 85,
    officialOverPowerPercent: (85 / 90) * 100,
  })

  // Then
  assert.equal(result.calculatedOverPower, 85)
  assert.equal(result.overPowerMatched, true)
  assert.equal(result.percentMatched, true)
  assert.equal(result.matched, true)
})

test('未解禁にすると計算値が減り公式値と不一致になること', () => {
  // Given
  const songs = [
    createSong({ id: 'locked', maxop: 90 }),
    createSong({ id: 'available', maxop: 80 }),
  ]
  const records = [
    createRecord({ id: 'locked', overpower: 85 }),
    createRecord({ id: 'available', overpower: 70 }),
  ]

  // When
  const result = buildLockedSongsOpComparison({
    songs,
    records,
    versions,
    lockedSongs: [{ id: 'locked', is_ultima: false }],
    officialOverPower: 155,
    officialOverPowerPercent: 91.17,
  })

  // Then
  assert.equal(result.calculatedOverPower, 70)
  assert.equal(result.calculatedOverPowerPercent, (70 / 80) * 100)
  assert.equal(result.overPowerMatched, false)
  assert.equal(result.percentMatched, false)
  assert.equal(result.matched, false)
})

test('公式OP%がnullのときはOP一致だけでmatchedを判定すること', () => {
  // Given
  const songs = [createSong({ id: 'song-a', maxop: 90 })]
  const records = [createRecord({ id: 'song-a', overpower: 85 })]

  // When
  const result = buildLockedSongsOpComparison({
    songs,
    records,
    versions,
    lockedSongs: [],
    officialOverPower: 85,
    officialOverPowerPercent: null,
  })

  // Then
  assert.equal(result.percentMatched, null)
  assert.equal(result.overPowerMatched, true)
  assert.equal(result.matched, true)
})

test('記録の更新日より後に追加された未プレイ楽曲も公式OP照合の計算に含めること', () => {
  const songs = [
    createSong({ id: 'old', maxop: 90, release: '2025-01-09T00:00:00Z' }),
    createSong({ id: 'new', maxop: 80, release: '2025-01-23T00:00:00Z' }),
  ]
  const records = [createRecord({ id: 'old', overpower: 85, updated_at: '2025-01-22T14:00:00Z' })]

  const result = buildLockedSongsOpComparison({
    songs,
    records,
    versions,
    lockedSongs: [],
    officialOverPower: 85,
    officialOverPowerPercent: (85 / 90) * 100,
  })

  assert.equal(result.calculatedOverPower, 85)
  assert.equal(result.calculatedOverPowerPercent, (85 / 170) * 100)
  assert.equal(result.overPowerMatched, true)
  assert.equal(result.percentMatched, false)
  assert.equal(result.matched, false)
})

test('候補曲の未解禁設定を試す間も候補外の設定を含め、解除すると元の公式値との一致に戻る', () => {
  // Given
  const songs = [
    createSong({ id: 'candidate' }),
    createSong({ id: 'outside' }),
    createSong({ id: 'remaining' }),
  ]
  const records = [
    createRecord({ id: 'candidate', overpower: 90 }),
    createRecord({ id: 'outside', overpower: 60 }),
    createRecord({ id: 'remaining', overpower: 30 }),
  ]
  const input = {
    songs,
    records,
    versions,
    officialOverPower: 120,
    officialOverPowerPercent: 66.66,
  }
  const savedOutside = { id: 'outside', is_ultima: false }

  // When
  const before = buildLockedSongsOpComparison({ ...input, lockedSongs: [savedOutside] })
  const selected = buildLockedSongsOpComparison({
    ...input,
    lockedSongs: [savedOutside, { id: 'candidate', is_ultima: false }],
  })
  const restored = buildLockedSongsOpComparison({ ...input, lockedSongs: [savedOutside] })

  // Then
  assert.equal(before.matched, true)
  assert.equal(selected.calculatedOverPower, 30)
  assert.equal(selected.matched, false)
  assert.equal(
    formatLockedSongsOverPowerDelta(selected.calculatedOverPower, input.officialOverPower),
    '-90.000'
  )
  assert.deepEqual(restored, before)
})

test('1000曲分のOPを合計しても浮動小数点誤差で公式値と不一致にならないこと', () => {
  // Given: 単純に加算すると60004.999999998996になり、小数第2位への切り捨てで公式値を下回る
  const ids = Array.from({ length: 1000 }, (_, index) => `song-${index}`)

  // When
  const result = buildLockedSongsOpComparison({
    songs: ids.map((id) => createSong({ id })),
    records: ids.map((id) => createRecord({ id, overpower: 60.005 })),
    versions,
    lockedSongs: [],
    officialOverPower: 60005,
    officialOverPowerPercent: 66.67,
  })

  // Then
  assert.equal(result.calculatedOverPower, 60005)
  assert.equal(result.overPowerMatched, true)
})
