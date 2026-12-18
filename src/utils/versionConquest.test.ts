import assert from 'node:assert/strict'
import test from 'node:test'
import type { PlayerDataDifficulty, PlayerRecordDTO } from '../types/api'
import {
  buildVersionConquestProgress,
  countConqueredVersions,
  isVersionConquered,
  normalizeVersionConquestViewSettings,
  type VersionConquestViewSettings,
} from './versionConquest'

/**
 * テスト用の通常譜面レコードを作る。
 *
 * @param id - 楽曲表示ID。
 * @param difficulty - 難易度。
 * @param score - スコア。0の場合は未プレイとして扱う。
 * @returns 指定値以外を既定値で埋めたレコード。
 */
const createRecord = (
  id: string,
  difficulty: PlayerDataDifficulty,
  score: number
): PlayerRecordDTO => ({
  is_played: score > 0,
  is_op_target: false,
  updated_at: null,
  difficulty,
  id,
  title: `曲${id}`,
  artist: '',
  const: 13,
  is_const_unknown: false,
  score,
  rating: 0,
  overpower: 0,
  justice_count: null,
  overpower_percent: 0,
  img: '',
  clear_lamp: score > 0 ? 'CLEAR' : null,
  combo_lamp: null,
  full_chain: null,
  slot: null,
})

const versionBySongId = new Map([
  ['a', { version: 'AIR' }],
  ['b', { version: 'AIR' }],
  ['c', { version: 'STAR' }],
  ['d', { version: 'UNKNOWN' }],
])

test('BASIC〜MASTERだけを追加バージョンごとに集計し、ULTIMAと一覧外のバージョンは数えないこと', () => {
  // Given
  const records = [
    createRecord('a', 'BASIC', 1_009_000),
    createRecord('a', 'MASTER', 900_000),
    createRecord('a', 'ULTIMA', 0),
    createRecord('b', 'EXPERT', 1_005_000),
    createRecord('c', 'MASTER', 1_009_500),
    createRecord('d', 'MASTER', 0),
  ]

  // When
  const result = buildVersionConquestProgress(records, versionBySongId, 'sss', [
    'CHUNITHM',
    'AIR',
    'STAR',
  ])

  // Then
  assert.deepEqual(
    result.map(({ version, count, total }) => ({ version, count, total })),
    [
      { version: 'AIR', count: 1, total: 3 },
      { version: 'STAR', count: 1, total: 1 },
    ]
  )
  assert.deepEqual(result[0].byDifficulty, {
    BASIC: { count: 1, total: 1 },
    ADVANCED: { count: 0, total: 0 },
    EXPERT: { count: 0, total: 1 },
    MASTER: { count: 0, total: 1 },
  })
})

test('未達成の譜面を楽曲ごとにまとめ、難易度順に並べること', () => {
  // Given: 難易度が逆順に並んだレコード
  const records = [
    createRecord('a', 'MASTER', 0),
    createRecord('a', 'BASIC', 0),
    createRecord('b', 'EXPERT', 1_009_000),
  ]

  // When
  const [air] = buildVersionConquestProgress(records, versionBySongId, 'played', ['AIR'])

  // Then
  assert.deepEqual(
    air.remainingSongs.map((song) => ({
      id: song.id,
      difficulties: song.charts.map((chart) => chart.difficulty),
    })),
    [{ id: 'a', difficulties: ['BASIC', 'MASTER'] }]
  )
})

test('全譜面が埋め条件を満たしたバージョンだけを制覇済みとして数えること', () => {
  // Given
  const records = [
    createRecord('a', 'BASIC', 1_000_000),
    createRecord('b', 'BASIC', 0),
    createRecord('c', 'BASIC', 1_000_000),
  ]

  // When
  const result = buildVersionConquestProgress(records, versionBySongId, 'clear', ['AIR', 'STAR'])

  // Then
  assert.deepEqual(
    result.map((progress) => isVersionConquered(progress)),
    [false, true]
  )
  assert.deepEqual(countConqueredVersions(result), { count: 1, total: 2 })
})

const fallback: VersionConquestViewSettings = { achievement: 'clear', hideConquered: false }

test('保存済みの表示設定を復元できること', () => {
  // Given
  const saved = { achievement: 'aj', hideConquered: true }

  // When
  const result = normalizeVersionConquestViewSettings(saved, ['clear', 'aj'], fallback)

  // Then
  assert.deepEqual(result, { achievement: 'aj', hideConquered: true })
})

test('選択肢にない埋め条件や不正な値は既定値へ戻すこと', () => {
  // Given
  const saved = { achievement: 'unknown', hideConquered: 'yes' }

  // When
  const result = normalizeVersionConquestViewSettings(saved, ['clear', 'aj'], fallback)

  // Then
  assert.deepEqual(result, fallback)
  assert.deepEqual(normalizeVersionConquestViewSettings(null, ['clear'], fallback), fallback)
})
