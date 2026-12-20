import assert from 'node:assert/strict'
import test from 'node:test'

import type {
  CourseDTO,
  PlayerDataCourseRecordChange,
  PlayerDataSongRecordChange,
  SongDTO,
  WorldsendSongDTO,
} from '../../types/api'
import {
  indexSongsByOfficialIdx,
  resolveRegisterScoreChartLevel,
  resolveRegisterScoreCourseTitle,
  resolveRegisterScoreSongMetrics,
  resolveRegisterScoreSongSortValues,
  resolveRegisterScoreSongTitle,
} from './registerScoreResolvers'

/** テスト用の通常楽曲マスタを生成する */
const createStandardSong = (): SongDTO => ({
  id: 'song-id',
  title: '通常楽曲',
  reading: null,
  name_folder_code: 'NUMBER',
  artist: 'アーティスト',
  genre: 'ジャンル',
  bpm: 180,
  release: null,
  official_idx: 'standard-idx',
  jacket: null,
  maxop: 0,
  is_maxop_unknown: false,
  op_target_difficulty: null,
  is_new: false,
  unlock_required: false,
  charts: { MASTER: { const: 15.4, is_const_unknown: false, notes: null } },
})

/** テスト用のWORLD'S END楽曲マスタを生成する */
const createWorldsendSong = (): WorldsendSongDTO => ({
  id: 'worldsend-id',
  title: "WORLD'S END楽曲",
  reading: null,
  name_folder_code: 'NUMBER',
  artist: 'アーティスト',
  genre: null,
  bpm: null,
  release: null,
  official_idx: 'worldsend-idx',
  jacket: null,
  is_new: false,
  unlock_required: false,
  charts: { WORLDSEND: { attribute: null, level_star: 5, notes: null } },
})

const standardChange: PlayerDataSongRecordChange = {
  record_type: 'standard',
  change_type: 'new',
  idx: 'standard-idx',
  diff: 'MASTER',
  before: null,
  after: { score: 1_000_000, clear_lamp: null, combo_lamp: null, full_chain: null },
}

const worldsendChange: PlayerDataSongRecordChange = {
  ...standardChange,
  record_type: 'worldsend',
  idx: 'worldsend-idx',
  diff: 'WE',
}

const courseChange: PlayerDataCourseRecordChange = {
  record_type: 'course',
  change_type: 'new',
  idx: 'course-idx',
  course_class: 'I',
  before: null,
  after: { score: 1_000_000, is_clear: true, combo_lamp: null },
}

test('公式IDのない楽曲を除き、同じ公式IDは先頭の楽曲で引けるようにする', () => {
  // Given: 公式IDのない楽曲と、公式IDが重複する楽曲。
  const first = createStandardSong()
  const duplicate = { ...createStandardSong(), title: '重複楽曲' }
  const { official_idx: _officialIdx, ...withoutIdx } = createStandardSong()

  // When: 公式IDで引けるようにする。
  const result = indexSongsByOfficialIdx<SongDTO>([withoutIdx, first, duplicate])

  // Then: 公式IDのある先頭の楽曲だけが入る。
  assert.deepEqual([...result.entries()], [['standard-idx', first]])
})

test("通常譜面とWORLD'S END譜面のタイトルを解決する", () => {
  // Given: 各種別に対応する楽曲マスタ。
  const standardSongs = indexSongsByOfficialIdx([createStandardSong()])
  const worldsendSongs = indexSongsByOfficialIdx([createWorldsendSong()])

  // When: 更新差分のタイトルを解決する。
  const standardTitle = resolveRegisterScoreSongTitle(standardChange, standardSongs, worldsendSongs)
  const worldsendTitle = resolveRegisterScoreSongTitle(
    worldsendChange,
    standardSongs,
    worldsendSongs
  )

  // Then: レコード種別に応じたマスタのタイトルを返す。
  assert.equal(standardTitle, '通常楽曲')
  assert.equal(worldsendTitle, "WORLD'S END楽曲")
})

test('コースと未登録楽曲はプレースホルダーのタイトルを返す', () => {
  // Given: 楽曲マスタが空の状態。
  const unknownStandardChange = { ...standardChange, idx: 'unknown' }

  // When: タイトルを解決する。
  const courseTitle = resolveRegisterScoreSongTitle(courseChange, new Map(), new Map())
  const unknownTitle = resolveRegisterScoreSongTitle(unknownStandardChange, new Map(), new Map())

  // Then: どちらもプレースホルダーを返す。
  assert.equal(courseTitle, '-')
  assert.equal(unknownTitle, '-')
})

test('レコード種別に応じて譜面レベルを解決する', () => {
  // Given: 通常譜面とWORLD\'S END譜面のマスタ。
  const standardSongs = indexSongsByOfficialIdx([createStandardSong()])
  const worldsendSongs = indexSongsByOfficialIdx([createWorldsendSong()])

  // When: 各種別の譜面レベルを解決する。
  const standardLevel = resolveRegisterScoreChartLevel(
    standardChange,
    standardSongs,
    worldsendSongs
  )
  const worldsendLevel = resolveRegisterScoreChartLevel(
    worldsendChange,
    standardSongs,
    worldsendSongs
  )
  const courseLevel = resolveRegisterScoreChartLevel(courseChange, standardSongs, worldsendSongs)

  // Then: 通常譜面はレベル表記、WORLD'S ENDは星表記、それ以外は未定義となる。
  assert.equal(standardLevel, '15')
  assert.equal(worldsendLevel, '★5')
  assert.equal(courseLevel, undefined)
})

test('通常譜面の表示レベルと単曲レーティングをソート用の数値へ変換する', () => {
  // Given: 譜面定数と登録後スコアを持つ通常譜面差分。
  const standardSongs = indexSongsByOfficialIdx([createStandardSong()])

  // When: ソート用の値を解決する。
  const result = resolveRegisterScoreSongSortValues(standardChange, standardSongs)

  // Then: 表示レベルの順序キーと単曲レーティングの百分の一単位を返す。
  assert.deepEqual(result, {
    level: 30,
    singleRating: 1640,
  })
})

test('WORLD’S ENDと未解決譜面はレベル・単曲レーティングのソート対象外にする', () => {
  // Given: WORLD’S END差分と空の通常譜面マスタ。
  const worldsendValues = resolveRegisterScoreSongSortValues(worldsendChange, new Map())
  const unknownValues = resolveRegisterScoreSongSortValues(
    { ...standardChange, idx: 'unknown' },
    new Map()
  )

  // Then: どちらもソート値をnullとして返す。
  assert.deepEqual(worldsendValues, { level: null, singleRating: null })
  assert.deepEqual(unknownValues, { level: null, singleRating: null })
})

test('コース名を解決し、未登録コースではプレースホルダーを返す', () => {
  // Given: 1件のコースマスタ。
  const courses: Pick<CourseDTO, 'idx' | 'name'>[] = [{ idx: 'course-idx', name: 'テストコース' }]

  // When: 登録済みと未登録のコース名を解決する。
  const resolvedTitle = resolveRegisterScoreCourseTitle(courseChange, courses)
  const unknownTitle = resolveRegisterScoreCourseTitle({ ...courseChange, idx: 'unknown' }, courses)

  // Then: マスタにある名前またはプレースホルダーを返す。
  assert.equal(resolvedTitle, 'テストコース')
  assert.equal(unknownTitle, '-')
})

test('前後のスコアとランプから単曲レーティング・OP値・OP%を算出する', () => {
  // Given: 同スコアでFCからAJに更新された記録。
  const change: PlayerDataSongRecordChange = {
    ...standardChange,
    change_type: 'updated',
    before: { ...standardChange.after, combo_lamp: 'FULL COMBO' },
    after: { ...standardChange.after, combo_lamp: 'ALL JUSTICE' },
  }
  // When: 閲覧時の定数15.4で前後の値を解決する。
  const result = resolveRegisterScoreSongMetrics(
    change,
    indexSongsByOfficialIdx([createStandardSong()])
  )
  // Then: レーティングは同じでもOP値とOP%はランプ更新を反映する。
  assert.deepEqual(result, {
    before: { singleRating: 16.4, overPower: 82.5, overPowerPercent: 89.67391 },
    after: { singleRating: 16.4, overPower: 83, overPowerPercent: 90.21739 },
  })
})

test('新規記録の更新前はnullとし、取得したマスタで更新後を解決できる', () => {
  // Given: 新規記録とまだ取得できていないマスタ。
  assert.equal(resolveRegisterScoreSongMetrics(standardChange, new Map()), null)
  // When: マスタ取得後に同じ記録を解決する。
  const result = resolveRegisterScoreSongMetrics(
    standardChange,
    indexSongsByOfficialIdx([createStandardSong()])
  )
  // Then: 未記録の前値と、計算できた後値を区別する。
  assert.equal(result?.before, null)
  assert.deepEqual(result?.after, {
    singleRating: 16.4,
    overPower: 82,
    overPowerPercent: 89.13043,
  })
})

test('WORLD’S ENDと未解決譜面には単曲メトリクスを返さない', () => {
  // Given: 通常マスタで計算できない種別または難易度。
  // When / Then: 対象外は0を計算せずnullを返す。
  assert.equal(
    resolveRegisterScoreSongMetrics(
      worldsendChange,
      indexSongsByOfficialIdx([createStandardSong()])
    ),
    null
  )
  assert.equal(
    resolveRegisterScoreSongMetrics(
      { ...standardChange, diff: 'ULTIMA' },
      indexSongsByOfficialIdx([createStandardSong()])
    ),
    null
  )
})

test('WORLD’S ENDは難易度によらずソート対象外にすること', () => {
  // Given: 通常難易度を持つWORLD’S END差分と対応する通常楽曲マスタ。
  const change = { ...worldsendChange, diff: 'MASTER' as const }
  const standardSongs = indexSongsByOfficialIdx([
    { ...createStandardSong(), official_idx: 'worldsend-idx' },
  ])

  // When: ソート用の値を解決する。
  const result = resolveRegisterScoreSongSortValues(change, standardSongs)

  // Then: レコード種別だけでソート対象外になる。
  assert.deepEqual(result, { level: null, singleRating: null })
})

test('WORLD’S ENDは難易度によらず単曲メトリクスを返さないこと', () => {
  // Given: 通常難易度を持つWORLD’S END差分と対応する通常楽曲マスタ。
  const change = { ...worldsendChange, diff: 'MASTER' as const }
  const standardSongs = indexSongsByOfficialIdx([
    { ...createStandardSong(), official_idx: 'worldsend-idx' },
  ])

  // When: 単曲メトリクスを解決する。
  const result = resolveRegisterScoreSongMetrics(change, standardSongs)

  // Then: レコード種別だけで対象外になる。
  assert.equal(result, null)
})
