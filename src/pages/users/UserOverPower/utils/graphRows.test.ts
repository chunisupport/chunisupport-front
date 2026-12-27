import assert from 'node:assert/strict'
import test from 'node:test'

import type { PlayerRecordDTO, SongDTO } from '../../../../types/api'
import { buildOverPowerSummary } from '../../../../usecases/overpower/overpowerSummary'
import type { OverPowerChartEntry, OverPowerSummaryRow } from '../../../../usecases/overpower/types'
import { buildGraphRows, groupChartRecordsByAxis } from './graphRows.ts'

/**
 * OVER POWERグラフ行テストで使う楽曲DTOを生成する。
 *
 * @param overrides - テストケースごとに上書きする楽曲DTOの一部。楽曲IDは必須。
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
 * OVER POWERグラフ行テストで使うプレイヤーレコードDTOを生成する。
 *
 * @param overrides - テストケースごとに上書きするプレイヤーレコードDTOの一部。
 * @returns 既定値を補完したプレイヤーレコードDTO。
 */
const createRecord = (overrides: Partial<PlayerRecordDTO> = {}): PlayerRecordDTO => ({
  is_played: true,
  is_op_target: true,
  updated_at: null,
  difficulty: 'MASTER',
  id: 'song-a',
  title: 'Song A',
  artist: 'Artist',
  const: 15,
  is_const_unknown: false,
  score: 1_010_000,
  rating: 17,
  overpower: 90,
  justice_count: null,
  overpower_percent: 100,
  img: '',
  clear_lamp: 'CLEAR',
  combo_lamp: null,
  full_chain: null,
  slot: null,
  ...overrides,
})

const summaryRow: OverPowerSummaryRow = {
  id: 'MASTER',
  label: 'MASTER',
  current: 180,
  max: 270,
  percent: 66.6666,
  count: 3,
}

test('buildGraphRows はスコア帯とコンボ帯の件数をサマリー行へ付与する', () => {
  // Given
  const recordsByLabel = new Map<string, PlayerRecordDTO[]>([
    [
      'MASTER',
      [
        createRecord({ id: 'max-aj', score: 1_010_000, combo_lamp: 'ALL JUSTICE' }),
        createRecord({ id: 'sss-fc', score: 1_009_000, combo_lamp: 'FULL COMBO' }),
        createRecord({ id: 'unplayed', is_played: false, score: 0, combo_lamp: null }),
      ],
    ],
  ])

  // When
  const [result] = buildGraphRows([summaryRow], recordsByLabel)

  // Then
  assert.equal(result?.scoreBands.find((band) => band.label === 'MAX')?.count, 1)
  assert.equal(result?.scoreBands.find((band) => band.label === 'SSS+')?.count, 1)
  assert.equal(result?.scoreBands.find((band) => band.label === 'OTHER')?.count, 1)
  assert.equal(result?.comboBands.find((band) => band.label === 'ALL JUSTICE')?.count, 1)
  assert.equal(result?.comboBands.find((band) => band.label === 'FULL COMBO')?.count, 1)
  assert.equal(result?.comboBands.find((band) => band.label === 'OTHER')?.count, 1)
})

test('譜面単位グラフはレコードがない未プレイ譜面をOTHERへ集計する', () => {
  // Given
  const song = createSong({ id: 'unplayed', genre: 'POPS' })
  const entries: OverPowerChartEntry[] = [
    {
      song,
      difficulty: 'MASTER',
      chartConst: 15,
      maxChartOverPower: 90,
      isMaxChartOverPowerUnknown: false,
      level: '15',
      versionName: 'VERSE',
      record: null,
    },
  ]

  // When
  const [result] = buildGraphRows(
    [{ ...summaryRow, id: 'all', label: 'ALL' }],
    groupChartRecordsByAxis(entries, 'all')
  )

  // Then
  assert.equal(result?.scoreBands.find((band) => band.label === 'OTHER')?.count, 1)
  assert.equal(result?.comboBands.find((band) => band.label === 'OTHER')?.count, 1)
})

test('指定した集計軸だけで未プレイを含むレコードを分類する', () => {
  // Given: ジャンル・レベル・バージョンが異なる譜面がある。
  const played = createRecord({ id: 'song-a' })
  const base = {
    difficulty: 'MASTER',
    chartConst: 15,
    maxChartOverPower: 90,
    isMaxChartOverPowerUnknown: false,
  } as const
  const entries: OverPowerChartEntry[] = [
    {
      ...base,
      song: createSong({ id: 'song-a', genre: 'POPS' }),
      level: '15',
      versionName: 'VERSE',
      record: played,
    },
    {
      ...base,
      song: createSong({ id: 'song-b', genre: 'ORIGINAL' }),
      level: '14+',
      versionName: 'VERSE',
      record: null,
    },
  ]

  // When & Then
  assert.deepEqual([...groupChartRecordsByAxis(entries, 'all')], [['all', [played, null]]])
  assert.deepEqual(
    [...groupChartRecordsByAxis(entries, 'genres')],
    [
      ['POPS', [played]],
      ['ORIGINAL', [null]],
    ]
  )
  assert.deepEqual(
    [...groupChartRecordsByAxis(entries, 'levels')],
    [
      ['15', [played]],
      ['14+', [null]],
    ]
  )
  assert.deepEqual([...groupChartRecordsByAxis(entries, 'versions')], [['VERSE', [played, null]]])
})

test('不明ジャンルとバージョンのグラフ内訳はサマリー件数と一致する', () => {
  // Given
  const songs = [
    createSong({ id: 'explicit-unknown', genre: '不明', release: null }),
    createSong({ id: 'empty-genre', genre: '', release: null }),
  ]
  const records = [createRecord({ id: 'explicit-unknown', combo_lamp: 'ALL JUSTICE' })]
  const summary = buildOverPowerSummary(songs, records, [], [])
  const entries = songs.map(
    (song): OverPowerChartEntry => ({
      song,
      difficulty: 'MASTER',
      chartConst: 15,
      maxChartOverPower: 90,
      isMaxChartOverPowerUnknown: false,
      level: '15',
      versionName: '',
      record: records.find((record) => record.id === song.id) ?? null,
    })
  )

  // When
  const rows = [
    ...buildGraphRows(summary.genres, groupChartRecordsByAxis(entries, 'genres')),
    ...buildGraphRows(summary.versions, groupChartRecordsByAxis(entries, 'versions')),
  ]

  // Then
  assert.equal(rows.length, 2)
  for (const row of rows) {
    assert.equal(row.summary.label, '不明')
    assert.equal(row.summary.count, 2)
    assert.equal(
      row.scoreBands.reduce((total, band) => total + band.count, 0),
      row.summary.count
    )
    assert.equal(
      row.comboBands.reduce((total, band) => total + band.count, 0),
      row.summary.count
    )
    assert.equal(row.scoreBands.find((band) => band.label === 'MAX')?.count, 1)
    assert.equal(row.scoreBands.find((band) => band.label === 'OTHER')?.count, 1)
    assert.equal(row.comboBands.find((band) => band.label === 'ALL JUSTICE')?.count, 1)
    assert.equal(row.comboBands.find((band) => band.label === 'OTHER')?.count, 1)
  }
})

test('SSS のスコアは SSS 帯に集計され OTHER にならない', () => {
  // Given
  const recordsByLabel = new Map<string, PlayerRecordDTO[]>([
    ['MASTER', [createRecord({ id: 'sss', score: 1008000, combo_lamp: null })]],
  ])

  // When
  const [result] = buildGraphRows([summaryRow], recordsByLabel)

  // Then
  assert.equal(result?.scoreBands.find((band) => band.label === 'SSS')?.count, 1)
  assert.equal(result?.scoreBands.find((band) => band.label === 'OTHER')?.count, 0)
})

test('SS+ のスコアは SS+ 帯に集計され OTHER にならない', () => {
  // Given
  const recordsByLabel = new Map<string, PlayerRecordDTO[]>([
    ['MASTER', [createRecord({ id: 'ss-plus', score: 1006000, combo_lamp: null })]],
  ])

  // When
  const [result] = buildGraphRows([summaryRow], recordsByLabel)

  // Then
  assert.equal(result?.scoreBands.find((band) => band.label === 'SS+')?.count, 1)
  assert.equal(result?.scoreBands.find((band) => band.label === 'OTHER')?.count, 0)
})

test('SS のスコアは SS 帯に集計され OTHER にならない', () => {
  // Given
  const recordsByLabel = new Map<string, PlayerRecordDTO[]>([
    ['MASTER', [createRecord({ id: 'ss', score: 1002000, combo_lamp: null })]],
  ])

  // When
  const [result] = buildGraphRows([summaryRow], recordsByLabel)

  // Then
  assert.equal(result?.scoreBands.find((band) => band.label === 'SS')?.count, 1)
  assert.equal(result?.scoreBands.find((band) => band.label === 'OTHER')?.count, 0)
})

test('S+ のスコアは S+ 帯に集計され OTHER にならない', () => {
  // Given
  const recordsByLabel = new Map<string, PlayerRecordDTO[]>([
    ['MASTER', [createRecord({ id: 's-plus', score: 995000, combo_lamp: null })]],
  ])

  // When
  const [result] = buildGraphRows([summaryRow], recordsByLabel)

  // Then
  assert.equal(result?.scoreBands.find((band) => band.label === 'S+')?.count, 1)
  assert.equal(result?.scoreBands.find((band) => band.label === 'OTHER')?.count, 0)
})

test('S のスコアは S 帯に集計され OTHER にならない', () => {
  // Given
  const recordsByLabel = new Map<string, PlayerRecordDTO[]>([
    ['MASTER', [createRecord({ id: 's', score: 980000, combo_lamp: null })]],
  ])

  // When
  const [result] = buildGraphRows([summaryRow], recordsByLabel)

  // Then
  assert.equal(result?.scoreBands.find((band) => band.label === 'S')?.count, 1)
  assert.equal(result?.scoreBands.find((band) => band.label === 'OTHER')?.count, 0)
})

test('FULL COMBO のランプは FULL COMBO 帯に集計され OTHER にならない', () => {
  // Given
  const recordsByLabel = new Map<string, PlayerRecordDTO[]>([
    ['MASTER', [createRecord({ id: 'fc', score: 1002000, combo_lamp: 'FULL COMBO' })]],
  ])

  // When
  const [result] = buildGraphRows([summaryRow], recordsByLabel)

  // Then
  assert.equal(result?.comboBands.find((band) => band.label === 'FULL COMBO')?.count, 1)
  assert.equal(result?.comboBands.find((band) => band.label === 'OTHER')?.count, 0)
})
