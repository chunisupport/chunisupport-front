import assert from 'node:assert/strict'
import test from 'node:test'
import type { PlayerRecordDTO, SongDTO } from '../../../../types/api'
import type { FilterState } from '../../../../types/recordFilter'
import {
  buildOverPowerChartEntries,
  selectOverPowerSongEntries,
} from '../../../../usecases/overpower/aggregation.ts'
import { createLockedSongKey } from '../../../../usecases/overpower/lockedSongsBatch.ts'
import { buildDefaultFilter } from '../../../../utils/recordFilterDefaults.ts'
import type { PlayerRecordWithSongMeta } from '../../../../utils/recordMerger.ts'
import { MAX_SCORE, SCORE_RANK_MIN_SCORES } from '../../../../utils/scoreRank.ts'
import { createSearchTextCache } from '../../../../utils/searchHelpers.ts'
import { buildUniFillMatrixRecordFilter } from '../../../../utils/uniFillMatrix.ts'
import {
  createRecordTitleMatcher,
  isRecordMatched,
  isRecordMatchedWithTitleMatcher,
} from './filtering'

const createRecord = (
  overrides: Partial<PlayerRecordWithSongMeta> = {}
): PlayerRecordWithSongMeta => {
  const record: PlayerRecordWithSongMeta = {
    is_played: true,
    is_op_target: true,
    updated_at: '2026-04-20T00:00:00Z',
    difficulty: 'MASTER',
    id: 'song-1',
    title: 'アルファ',
    reading: 'アルファ',
    artist: 'LeaF',
    const: 14.5,
    is_const_unknown: false,
    score: 1005000,
    rating: 16.5,
    overpower: 80,
    justice_count: null,
    overpower_percent: 91.42,
    img: 'image',
    clear_lamp: 'CLEAR',
    combo_lamp: null,
    full_chain: null,
    slot: null,
    genre: 'POPS & ANIME',
    name_folder_code: 'SA',
    release: '2024-01-01',
    release_version: 'VERSE',
    notes: 1200,
  }
  return Object.assign(record, overrides)
}

test('isRecordMatched はアーティスト名でも検索できる', () => {
  const record = createRecord({ artist: 'LeaF' })
  const filters = { ...buildDefaultFilter(), title: 'leaf' }

  assert.equal(isRecordMatched(record, filters), true)
})

test('isRecordMatched は reading 正規化したクエリでも検索できる', () => {
  const record = createRecord({ reading: 'カッツ' })
  const filters = { ...buildDefaultFilter(), title: 'ガッツ' }

  assert.equal(isRecordMatched(record, filters), true)
})

test('通常レコードは読みが空欄なら曲名を読みとして検索する', () => {
  // Given: 読みがないレコードと、濁点・小書きカナ・長音を正規化した検索条件。
  const filters = { ...buildDefaultFilter(), title: 'カツツコウヒウ' }
  for (const reading of [undefined, null, '', ' ', '\t\n　']) {
    const record = createRecord({ title: 'ガッツ・コーヒー', reading })

    // When / Then: 曲名を読みとして使うため一致する。
    assert.equal(isRecordMatched(record, filters), true)
  }

  // Then: 設定済みの読みは曲名の読みで上書きしない。
  assert.equal(
    isRecordMatched(createRecord({ title: 'ガッツ・コーヒー', reading: 'ソラ' }), filters),
    false
  )
})

test('isRecordMatchedWithTitleMatcher は事前生成したマッチャーで一致判定できる', () => {
  const record = createRecord({ artist: 'LeaF', reading: 'カッツ' })
  const filters = { ...buildDefaultFilter(), title: 'ｶﾞｯﾂ' }
  const matcher = createRecordTitleMatcher(filters.title)

  assert.equal(isRecordMatchedWithTitleMatcher(record, filters, matcher), true)
})

test('createRecordTitleMatcher は末尾の全角英字を残して一致判定できる', () => {
  // Given: 曲名末尾が全角英字のレコードと、同じ文字を含む確定済み検索語
  const record = createRecord({ title: 'TESTＡ' })
  const matcher = createRecordTitleMatcher('TESTＡ')

  // Then: 末尾の全角英字を含めて一致し、末尾付きの検索語は短い曲名や無関係な曲に一致しない
  assert.equal(matcher(record), true)
  assert.equal(createRecordTitleMatcher('TESTＡ')(createRecord({ title: 'TEST' })), false)
  assert.equal(
    createRecordTitleMatcher('Ａ')(
      createRecord({ title: 'かもねぎ', artist: '東雲めぐ', reading: 'カモネギ' })
    ),
    false
  )
  assert.equal(
    createRecordTitleMatcher('かもｎ')(
      createRecord({ title: 'かもねぎ', artist: '東雲めぐ', reading: 'カモネギ' })
    ),
    false
  )
})

test('既定の全バージョン選択ではバージョン不明のレコードを表示し、絞り込むと除外する', () => {
  // Given: 公開済みバージョンがある既定フィルターと、配信日未登録のレコード。
  const versions = [
    { name: 'CHUNITHM VERSE', short_name: 'VERSE', released_at: '2024-12-12' },
    { name: 'CHUNITHM X-VERSE', short_name: 'X-VERSE', released_at: '2026-01-01' },
  ]
  const genres = [{ id: 1, name: 'POPS & ANIME', sort_order: 1 }]
  const filters = buildDefaultFilter(genres, versions, '2026-10-22')
  const unknown = createRecord({ release: null, release_version: '不明' })
  const known = createRecord({ release: '2026-01-01', release_version: 'X-VERSE' })

  // When / Then: 全選択は未指定なので不明も含め、一部選択では不明を除外する。
  assert.equal(filters.versions, null)
  assert.equal(isRecordMatched(unknown, filters), true)
  assert.equal(isRecordMatched(known, filters), true)
  assert.equal(isRecordMatched(unknown, { ...filters, versions: [] }), true)
  assert.equal(isRecordMatched(unknown, { ...filters, versions: ['X-VERSE'] }), false)
  assert.equal(isRecordMatched(known, { ...filters, versions: ['X-VERSE'] }), true)
  assert.equal(isRecordMatched(known, { ...filters, versions: ['VERSE'] }), false)
})

test('isRecordMatched は難易度・ジャンル・バージョンの条件を判定できる', () => {
  const record = createRecord({
    difficulty: 'EXPERT',
    genre: 'niconico',
    release_version: 'LUMINOUS',
  })
  const matchedFilters: FilterState = {
    ...buildDefaultFilter(),
    difficulties: ['EXPERT'],
    genres: ['niconico'],
    versions: ['LUMINOUS'],
  }

  assert.equal(isRecordMatched(record, matchedFilters), true)
  assert.equal(isRecordMatched(record, { ...matchedFilters, difficulties: ['MASTER'] }), false)
  assert.equal(isRecordMatched(record, { ...matchedFilters, genres: ['VARIETY'] }), false)
  assert.equal(isRecordMatched(record, { ...matchedFilters, versions: ['VERSE'] }), false)
})

test('isRecordMatched は現在のOP対象譜面だけに絞り込める', () => {
  // Given
  const matchedFilters: FilterState = {
    ...buildDefaultFilter(),
    opTargetOnly: true,
    opTargetType: 'current',
  }

  // When & Then
  assert.equal(isRecordMatched(createRecord({ is_op_target: true }), matchedFilters), true)
  assert.equal(isRecordMatched(createRecord({ is_op_target: false }), matchedFilters), false)
})

test('isRecordMatched は集計対象キーで未プレイの譜面も絞り込める', () => {
  // Given: ULTIMAが未解禁の曲で、共通集計が未プレイMASTERへフォールバックする。
  const song: SongDTO = {
    id: 'song-1',
    title: 'Song',
    reading: null,
    name_folder_code: 'NUMBER',
    genre: 'POPS',
    artist: 'Artist',
    release: null,
    bpm: null,
    jacket: null,
    charts: {
      MASTER: { const: 14, notes: null, is_const_unknown: false },
      ULTIMA: { const: 16, notes: null, is_const_unknown: false },
    },
    maxop: 95,
    is_maxop_unknown: false,
    op_target_difficulty: 'ULTIMA',
    is_new: false,
    unlock_required: false,
  }
  const records: PlayerRecordDTO[] = [
    {
      ...createRecord({ id: 'song-1', is_op_target: false, is_played: false }),
      difficulty: 'MASTER',
    },
  ]
  const selected = selectOverPowerSongEntries(
    buildOverPowerChartEntries([song], records, [], [{ id: 'song-1', is_ultima: true }])
  )
  const selectedKey = `${selected[0].currentChart.song.id}:${selected[0].currentChart.difficulty}`
  const filters: FilterState = {
    ...buildDefaultFilter(),
    opTargetOnly: true,
    opTargetType: 'aggregated',
  }

  // When & Then
  assert.equal(
    isRecordMatched(
      records[0] as PlayerRecordWithSongMeta,
      filters,
      new Map(),
      new Set(),
      new Set([selectedKey])
    ),
    true
  )
  assert.equal(
    isRecordMatched(
      createRecord({ id: 'song-2', is_op_target: false }),
      filters,
      new Map(),
      new Set(),
      new Set([selectedKey])
    ),
    false
  )
})

test('isRecordMatched はOP理論値対象と選択中の難易度をAND条件で判定する', () => {
  // Given
  const theoreticalFilters: FilterState = {
    ...buildDefaultFilter(),
    difficulties: ['EXPERT', 'MASTER', 'ULTIMA'],
    opTargetOnly: true,
    opTargetType: 'theoretical',
  }
  const theoreticalTargetDifficultyBySongId = new Map([
    ['master-song', 'MASTER' as const],
    ['ultima-song', 'ULTIMA' as const],
  ])

  // When & Then
  assert.equal(
    isRecordMatched(
      createRecord({ id: 'master-song', difficulty: 'MASTER', is_op_target: false }),
      theoreticalFilters,
      theoreticalTargetDifficultyBySongId
    ),
    true
  )
  assert.equal(
    isRecordMatched(
      createRecord({ id: 'ultima-song', difficulty: 'ULTIMA', is_op_target: false }),
      theoreticalFilters,
      theoreticalTargetDifficultyBySongId
    ),
    true
  )
  assert.equal(
    isRecordMatched(
      createRecord({ id: 'ultima-song', difficulty: 'MASTER', is_op_target: true }),
      theoreticalFilters,
      theoreticalTargetDifficultyBySongId
    ),
    false
  )
  assert.equal(
    isRecordMatched(
      createRecord({ id: 'ultima-song', difficulty: 'ULTIMA' }),
      { ...theoreticalFilters, difficulties: ['MASTER'] },
      theoreticalTargetDifficultyBySongId
    ),
    false
  )
})

test('isRecordMatchedWithTitleMatcher はお気に入り楽曲だけに絞り込める', () => {
  // Given
  const filters: FilterState = { ...buildDefaultFilter(), favoriteSongsOnly: true }
  const matcher = createRecordTitleMatcher(filters.title)

  // When & Then
  assert.equal(
    isRecordMatchedWithTitleMatcher(
      createRecord({ id: 'favorite' }),
      filters,
      matcher,
      new Set(['favorite'])
    ),
    true
  )
  assert.equal(
    isRecordMatchedWithTitleMatcher(
      createRecord({ id: 'other' }),
      filters,
      matcher,
      new Set(['favorite'])
    ),
    false
  )
})

test('isRecordMatched は通常未解禁曲とULTIMA未解禁譜面を除外できる', () => {
  // Given
  const filters: FilterState = { ...buildDefaultFilter(), excludeLockedSongs: true }
  const normalLockedKeys = new Set([createLockedSongKey('song-1', false)])
  const ultimaLockedKeys = new Set([createLockedSongKey('song-1', true)])

  // When
  const normalLockedMaster = isRecordMatched(
    createRecord({ difficulty: 'MASTER' }),
    filters,
    new Map(),
    normalLockedKeys
  )
  const normalLockedUltima = isRecordMatched(
    createRecord({ difficulty: 'ULTIMA' }),
    filters,
    new Map(),
    normalLockedKeys
  )
  const ultimaLockedMaster = isRecordMatched(
    createRecord({ difficulty: 'MASTER' }),
    filters,
    new Map(),
    ultimaLockedKeys
  )
  const ultimaLockedUltima = isRecordMatched(
    createRecord({ difficulty: 'ULTIMA' }),
    filters,
    new Map(),
    ultimaLockedKeys
  )

  // Then
  assert.equal(normalLockedMaster, false)
  assert.equal(normalLockedUltima, false)
  assert.equal(ultimaLockedMaster, true)
  assert.equal(ultimaLockedUltima, false)
})

test('isRecordMatched は譜面定数とスコアの範囲を判定できる', () => {
  const record = createRecord({ const: 14.7, score: 1007500 })
  const matchedFilters: FilterState = {
    ...buildDefaultFilter(),
    const: {
      min: 14.6,
      max: 14.8,
    },
    score: {
      min: 1007000,
      max: 1008000,
    },
  }

  assert.equal(isRecordMatched(record, matchedFilters), true)
  assert.equal(
    isRecordMatched(record, { ...matchedFilters, const: { ...matchedFilters.const, min: 14.8 } }),
    false
  )
  assert.equal(
    isRecordMatched(record, { ...matchedFilters, const: { ...matchedFilters.const, max: 14.6 } }),
    false
  )
  assert.equal(
    isRecordMatched(record, {
      ...matchedFilters,
      score: { ...matchedFilters.score, min: 1008000 },
    }),
    false
  )
  assert.equal(
    isRecordMatched(record, {
      ...matchedFilters,
      score: { ...matchedFilters.score, max: 1007000 },
    }),
    false
  )
})

test('単曲レートの上限比較は0.01単位で隣の段階を除外しない', () => {
  // Given: 17.45から0.01を引くと17.439999999999998になり、直接比較では17.44を除外する
  const filters: FilterState = {
    ...buildDefaultFilter(),
    rating: { min: null, max: 17.45 - 0.01 },
  }

  // When & Then
  assert.equal(isRecordMatched(createRecord({ rating: 17.44 }), filters), true)
  assert.equal(isRecordMatched(createRecord({ rating: 17.45 }), filters), false)
})

test('単曲レート範囲は境界を含み定数不明譜面を除外する', () => {
  // Given
  const filters: FilterState = {
    ...buildDefaultFilter(),
    rating: { min: 17.45, max: 18 },
  }

  // When & Then
  assert.equal(isRecordMatched(createRecord({ rating: 17.45 }), filters), true)
  assert.equal(isRecordMatched(createRecord({ rating: 18 }), filters), true)
  assert.equal(isRecordMatched(createRecord({ rating: 17.44 }), filters), false)
  assert.equal(isRecordMatched(createRecord({ rating: 18.01 }), filters), false)
  assert.equal(
    isRecordMatched(createRecord({ rating: 17.5, is_const_unknown: true }), filters),
    false
  )
})

test('isRecordMatched はJUSTICE数の範囲をAJ済み譜面だけに適用する', () => {
  const record = createRecord({
    combo_lamp: 'ALL JUSTICE',
    justice_count: 12,
  })
  const matchedFilters: FilterState = {
    ...buildDefaultFilter(),
    justiceCount: {
      min: 10,
      max: 15,
    },
  }

  assert.equal(isRecordMatched(record, matchedFilters), true)
  assert.equal(isRecordMatched(record, { ...matchedFilters, combo_lamp: ['FULL COMBO'] }), false)
  assert.equal(
    isRecordMatched(record, {
      ...matchedFilters,
      justiceCount: { ...matchedFilters.justiceCount, min: 13 },
    }),
    false
  )
  assert.equal(
    isRecordMatched(record, {
      ...matchedFilters,
      justiceCount: { ...matchedFilters.justiceCount, max: 11 },
    }),
    false
  )
  assert.equal(
    isRecordMatched(createRecord({ combo_lamp: 'FULL COMBO', justice_count: 12 }), matchedFilters),
    false
  )
  assert.equal(
    isRecordMatched(
      createRecord({ combo_lamp: 'ALL JUSTICE', justice_count: null }),
      matchedFilters
    ),
    false
  )
})

test('isRecordMatched はJUSTICE数指定中もAJCのコンボランプ条件を適用する', () => {
  // Given: JUSTICE数が範囲内にあるAJCと通常AJ、およびAJCだけを選択したフィルター。
  const filters: FilterState = {
    ...buildDefaultFilter(),
    justiceCount: {
      min: 0,
      max: 5,
    },
    combo_lamp: ['ALL JUSTICE CRITICAL'],
  }
  const allJusticeCritical = createRecord({
    combo_lamp: 'ALL JUSTICE',
    score: MAX_SCORE,
    justice_count: 0,
  })
  const allJustice = createRecord({
    combo_lamp: 'ALL JUSTICE',
    score: MAX_SCORE - 1,
    justice_count: 2,
  })

  // When: JUSTICE数とコンボランプの複合条件でレコードを判定する。
  const criticalMatched = isRecordMatched(allJusticeCritical, filters)
  const justiceMatched = isRecordMatched(allJustice, filters)

  // Then: 両方の条件を満たすAJCだけが残る。
  assert.equal(criticalMatched, true)
  assert.equal(justiceMatched, false)
})

test('isRecordMatched はOVER POWERの範囲をプレイ済み譜面だけに適用する', () => {
  const record = createRecord({ overpower: 88.123 })
  const matchedFilters: FilterState = {
    ...buildDefaultFilter(),
    overPower: {
      min: 88,
      max: 88.5,
    },
  }

  assert.equal(isRecordMatched(record, matchedFilters), true)
  assert.equal(
    isRecordMatched(record, {
      ...matchedFilters,
      overPower: { ...matchedFilters.overPower, min: 88.124 },
    }),
    false
  )
  assert.equal(
    isRecordMatched(record, {
      ...matchedFilters,
      overPower: { ...matchedFilters.overPower, max: 88.122 },
    }),
    false
  )
  assert.equal(
    isRecordMatched(createRecord({ is_played: false, overpower: 88.123 }), matchedFilters),
    false
  )
})

test('isRecordMatched はランプ条件を判定できる', () => {
  const record = createRecord({
    combo_lamp: 'FULL COMBO',
    full_chain: 'FULL CHAIN GOLD',
    clear_lamp: 'HARD',
  })
  const matchedFilters: FilterState = {
    ...buildDefaultFilter(),
    combo_lamp: ['FULL COMBO'],
    chain_lamp: ['FULL CHAIN GOLD'],
    hard_lamp: ['HARD'],
  }

  assert.equal(isRecordMatched(record, matchedFilters), true)
  assert.equal(isRecordMatched(record, { ...matchedFilters, combo_lamp: ['ALL JUSTICE'] }), false)
  assert.equal(
    isRecordMatched(record, { ...matchedFilters, chain_lamp: ['FULL CHAIN PLATINUM'] }),
    false
  )
  assert.equal(isRecordMatched(record, { ...matchedFilters, hard_lamp: ['CLEAR'] }), false)
})

test('isRecordMatched はALL JUSTICE CRITICALをコンボランプ条件として判定できる', () => {
  // Given: 理論値の ALL JUSTICE レコードと AJC だけを選択したフィルター。
  const record = createRecord({ combo_lamp: 'ALL JUSTICE', score: MAX_SCORE })
  const filters: FilterState = {
    ...buildDefaultFilter(),
    combo_lamp: ['ALL JUSTICE CRITICAL'],
  }

  // When: レコードをフィルターする。
  const matched = isRecordMatched(record, filters)
  const nonCritical = isRecordMatched(
    createRecord({ combo_lamp: 'ALL JUSTICE', score: MAX_SCORE - 1 }),
    filters
  )

  // Then: 理論値の ALL JUSTICE だけが一致する。
  assert.equal(matched, true)
  assert.equal(nonCritical, false)
})

test('プレイ済み未達成のフィルターは未プレイだけを一致させ、スコア未達成はプレイ済み0点を残す', () => {
  // Given: プレイ済み0点、未プレイ、通常のプレイ済みスコア。
  const playedZero = createRecord({
    is_played: true,
    score: 0,
    combo_lamp: null,
    full_chain: null,
    clear_lamp: null,
  })
  const unplayed = createRecord({
    is_played: false,
    score: 0,
    combo_lamp: null,
    full_chain: null,
    clear_lamp: null,
  })
  const played = createRecord({ is_played: true, score: 1_005_000 })
  const playedFilter = buildUniFillMatrixRecordFilter(buildDefaultFilter(), {
    difficulty: 'MASTER',
    achievement: 'played',
    excludeLockedSongs: false,
  })
  const sssFilter = buildUniFillMatrixRecordFilter(buildDefaultFilter(), {
    difficulty: 'MASTER',
    achievement: 'sss',
    excludeLockedSongs: false,
  })

  // When / Then: プレイ済み条件の未達成は未プレイだけが対象。
  assert.equal(isRecordMatched(playedZero, playedFilter), false)
  assert.equal(isRecordMatched(unplayed, playedFilter), true)
  assert.equal(isRecordMatched(played, playedFilter), false)

  // Then: スコア系の未達成はプレイ済み0点と未プレイを残し、達成済みスコアを除く。
  assert.equal(sssFilter.unplayedOnly, false)
  assert.deepEqual(sssFilter.score, { min: 0, max: SCORE_RANK_MIN_SCORES.SSS - 1 })
  assert.equal(isRecordMatched(playedZero, sssFilter), true)
  assert.equal(isRecordMatched(unplayed, sssFilter), true)
  assert.equal(isRecordMatched(played, sssFilter), true)
  assert.equal(
    isRecordMatched(createRecord({ is_played: true, score: SCORE_RANK_MIN_SCORES.SSS }), sssFilter),
    false
  )
})

test('isRecordMatched は未プレイ除外と未プレイのスコア0扱いを判定できる', () => {
  const record = createRecord({
    is_played: false,
    score: 0,
    combo_lamp: null,
    full_chain: null,
    clear_lamp: null,
  })

  assert.equal(isRecordMatched(record, { ...buildDefaultFilter(), excludeNoPlay: true }), false)
  assert.equal(isRecordMatched(record, { ...buildDefaultFilter(), unplayedOnly: true }), true)
  assert.equal(
    isRecordMatched(
      createRecord({
        is_played: true,
        score: 0,
        combo_lamp: null,
        full_chain: null,
        clear_lamp: null,
      }),
      {
        ...buildDefaultFilter(),
        score: { min: 0, max: 0 },
        scoreFilterMode: 'number',
      }
    ),
    true
  )
  assert.equal(
    isRecordMatched(record, {
      ...buildDefaultFilter(),
      score: {
        min: 0,
        max: 0,
      },
      combo_lamp: [null],
      chain_lamp: [null],
      hard_lamp: [null],
    }),
    true
  )
  const minScoreFilter = buildDefaultFilter()
  assert.equal(
    isRecordMatched(record, { ...minScoreFilter, score: { ...minScoreFilter.score, min: 1 } }),
    false
  )
})

test('isRecordMatched は楽曲名順が指定されている場合に一致するフォルダだけを対象にする', () => {
  // Given
  const filters: FilterState = { ...buildDefaultFilter(), nameFolders: ['A', 'KA'] }

  // When & Then
  assert.equal(isRecordMatched(createRecord({ name_folder_code: 'KA' }), filters), true)
  assert.equal(isRecordMatched(createRecord({ name_folder_code: 'SA' }), filters), false)
  assert.equal(isRecordMatched(createRecord({ name_folder_code: null }), filters), false)
})

test('isRecordMatched は楽曲名順が null の場合に全フォルダを対象にする', () => {
  // Given
  const filters: FilterState = { ...buildDefaultFilter(), nameFolders: null }

  // When & Then
  assert.equal(isRecordMatched(createRecord({ name_folder_code: 'SA' }), filters), true)
  assert.equal(isRecordMatched(createRecord({ name_folder_code: null }), filters), true)
})

test('isRecordMatched は楽曲名順が空配列の場合にどのレコードにも一致しない', () => {
  // Given
  const filters: FilterState = { ...buildDefaultFilter(), nameFolders: [] }

  // When & Then
  assert.equal(isRecordMatched(createRecord({ name_folder_code: 'SA' }), filters), false)
})

test('検索文字列を変えても同じレコードの正規化結果をキャッシュから再利用すること', () => {
  // Given
  const record = createRecord({ title: 'アルファ', artist: 'LeaF', reading: 'あるふぁ' })
  const getSearchText = createSearchTextCache<PlayerRecordWithSongMeta>()
  const cachedText = getSearchText(record)

  // When
  const results = ['leaf', 'アルフ', '存在しない曲'].map((query) =>
    createRecordTitleMatcher(query, getSearchText)(record)
  )

  // Then
  assert.deepEqual(results, [true, true, false])
  assert.equal(getSearchText(record), cachedText)
})

for (const { query, expected } of [
  { query: 'injected', expected: true },
  { query: 'アルファ', expected: false },
  { query: '存在しない曲', expected: false },
]) {
  test(`曲名マッチャーはレコード本体ではなく注入された検索用文字列で「${query}」を判定すること`, () => {
    // Given: 本体に存在しない検索語を含む正規化結果。
    const record = createRecord({ title: 'アルファ', artist: 'LeaF', reading: 'あるふぁ' })
    const requestedRecords: PlayerRecordWithSongMeta[] = []
    const matcher = createRecordTitleMatcher(query, (source) => {
      requestedRecords.push(source)
      return {
        normalizedTitle: 'injected',
        normalizedArtist: '',
        normalizedReading: '',
      }
    })

    // When: 注入した検索用文字列で判定する。
    const result = matcher(record)

    // Then: 本体を再正規化せず、渡されたレコードで注入関数を呼び出す。
    assert.equal(result, expected)
    assert.deepEqual(requestedRecords, [record])
    assert.equal(requestedRecords[0], record)
  })
}

test('譜面定数フィルターは下限と上限に一致するレコードを含める', () => {
  // Given: 下限と上限ちょうどの譜面定数のレコード。
  const filters: FilterState = { ...buildDefaultFilter(), const: { min: 14.6, max: 14.8 } }

  // When / Then: 境界値は除外せず残す。
  assert.equal(isRecordMatched(createRecord({ const: 14.6 }), filters), true)
  assert.equal(isRecordMatched(createRecord({ const: 14.8 }), filters), true)
})

test('JUSTICE数フィルターは上限に一致するレコードを含める', () => {
  // Given: 上限と同じJUSTICE数のAJレコード。
  const filters: FilterState = { ...buildDefaultFilter(), justiceCount: { min: 10, max: 15 } }

  // When / Then: 上限ちょうどは除外しない。
  assert.equal(
    isRecordMatched(createRecord({ combo_lamp: 'ALL JUSTICE', justice_count: 15 }), filters),
    true
  )
})

test('OVER POWERフィルターは下限と上限に一致するレコードを含める', () => {
  // Given: 境界値と同じOVER POWERのレコード。
  const filters: FilterState = { ...buildDefaultFilter(), overPower: { min: 88, max: 88.5 } }

  // When / Then: 境界値は除外せず残す。
  assert.equal(isRecordMatched(createRecord({ overpower: 88 }), filters), true)
  assert.equal(isRecordMatched(createRecord({ overpower: 88.5 }), filters), true)
})

test('通常レコードの上位%が指定範囲の境界内にあるときだけ一致する', () => {
  // Given
  const filters = { ...buildDefaultFilter(), topPercent: { min: 1.25, max: 5.75 } }
  const records = [1.24, 1.25, 3.5, 5.75, 5.76, null, undefined].map((top_percent) =>
    createRecord({ top_percent })
  )

  // When
  const matched = records.filter((record) => isRecordMatched(record, filters))

  // Then
  assert.deepEqual(
    matched.map((record) => record.top_percent),
    [1.25, 3.5, 5.75]
  )
  assert.equal(
    isRecordMatched(createRecord({ top_percent: 3.5, is_played: false }), filters),
    false
  )
  assert.equal(isRecordMatched(createRecord({ top_percent: null }), buildDefaultFilter()), true)
})
