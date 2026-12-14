import assert from 'node:assert/strict'
import test from 'node:test'
import { createSongFilters, filterSongs } from './songFilters'

const versions = [
  { name: 'CHUNITHM', short_name: 'ORI', released_at: '2015-07-16' },
  { name: 'CHUNITHM PLUS', short_name: 'ORI+', released_at: '2016-02-04' },
]
const songs = [
  { genre: 'A', bpm: 150, release: '2015-07-16', name_folder_code: 'A' },
  { genre: 'B', bpm: 180.5, release: '2016-02-03T00:00:00+09:00', name_folder_code: 'KA' },
  { genre: 'C', bpm: 200, release: '2016-02-04', name_folder_code: 'A' },
  { genre: 'A', bpm: null, release: null, name_folder_code: 'NUMBER' },
]

test('未指定では不明値も含め元の順序ですべて返す', () => {
  assert.deepEqual(filterSongs(songs, createSongFilters(), versions), songs)
})

test('BPMの上下限を含み、不明値を除外する', () => {
  const filters = { ...createSongFilters(), bpmMin: '150', bpmMax: '180.5' }
  assert.deepEqual(filterSongs(songs, filters, versions), songs.slice(0, 2))
})

test('片側だけのBPM範囲も適用する', () => {
  assert.deepEqual(filterSongs(songs, { ...createSongFilters(), bpmMax: '150' }, versions), [
    songs[0],
  ])
  assert.deepEqual(filterSongs(songs, { ...createSongFilters(), bpmMin: '200' }, versions), [
    songs[2],
  ])
})

test('末尾が小数点のBPMは整数部分として適用する', () => {
  // Given: 入力途中の「180.」で止めた上限
  const filters = { ...createSongFilters(), bpmMax: '180.' }

  // When
  const result = filterSongs(songs, filters, versions)

  // Then: 上限 180 として絞り込まれる
  assert.deepEqual(result, [songs[0]])
})

test('追加日の両端を含み、時刻に影響されず不明値を除外する', () => {
  const filters = { ...createSongFilters(), releaseMin: '2015-07-16', releaseMax: '2016-02-03' }
  assert.deepEqual(filterSongs(songs, filters, versions), songs.slice(0, 2))
})

test('バージョン稼働日の前日と当日を分ける', () => {
  assert.deepEqual(
    filterSongs(songs, { ...createSongFilters(), versions: ['CHUNITHM'] }, versions),
    songs.slice(0, 2)
  )
  assert.deepEqual(
    filterSongs(songs, { ...createSongFilters(), versions: ['CHUNITHM PLUS'] }, versions),
    [songs[2]]
  )
})

test('ジャンルとバージョン内はOR、異なる条件間はANDで絞る', () => {
  const filters = {
    ...createSongFilters(),
    genres: ['A', 'B'],
    versions: ['CHUNITHM', 'CHUNITHM PLUS'],
    bpmMin: '160',
  }
  assert.deepEqual(filterSongs(songs, filters, versions), [songs[1]])
})

test('選択した各ジャンルと各バージョンを採用し、条件が1つだけ不一致の楽曲を除外する', () => {
  // Given: 各選択肢の採用行と、ジャンル・バージョン・BPMだけが不一致の行
  const input = [
    { id: 'genre-only', genre: 'C', bpm: 170, release: '2015-07-16', name_folder_code: 'A' },
    { id: 'selected-b-plus', genre: 'B', bpm: 180, release: '2016-02-04', name_folder_code: 'A' },
    { id: 'version-only', genre: 'A', bpm: 170, release: '2017-02-09', name_folder_code: 'A' },
    { id: 'bpm-only', genre: 'A', bpm: 159, release: '2015-07-16', name_folder_code: 'A' },
    {
      id: 'selected-a-original',
      genre: 'A',
      bpm: 160,
      release: '2015-07-16',
      name_folder_code: 'A',
    },
  ]
  const availableVersions = [
    ...versions,
    { name: 'CHUNITHM AIR', short_name: 'AIR', released_at: '2017-02-09' },
  ]
  const filters = {
    ...createSongFilters(),
    genres: ['A', 'B'],
    versions: ['CHUNITHM', 'CHUNITHM PLUS'],
    bpmMin: '160',
  }

  // When: 複数のジャンルとバージョン、BPM下限を指定する
  const result = filterSongs(input, filters, availableVersions)

  // Then: 各選択肢をORで採用し、3条件すべてを満たす行だけを元の順序で返す
  assert.deepEqual(
    result.map((song) => song.id),
    ['selected-b-plus', 'selected-a-original']
  )
})

test('逆転した範囲では該当なしとなる', () => {
  assert.deepEqual(
    filterSongs(songs, { ...createSongFilters(), bpmMin: '200', bpmMax: '150' }, versions),
    []
  )
  assert.deepEqual(
    filterSongs(
      songs,
      { ...createSongFilters(), releaseMin: '2016-02-04', releaseMax: '2015-07-16' },
      versions
    ),
    []
  )
})

test('リセット用の初期状態は全選択を表す', () => {
  const filters = createSongFilters()
  filters.genres = ['A']
  assert.equal(createSongFilters().genres, null)
})

test('WORLD’S ENDのジャンル不明値は条件指定時だけ除外する', () => {
  const unknown = [{ genre: null, bpm: 150, release: '2015-07-16', name_folder_code: 'A' }]
  assert.deepEqual(filterSongs(unknown, createSongFilters(), versions), unknown)
  assert.deepEqual(filterSongs(unknown, { ...createSongFilters(), genres: ['A'] }, versions), [])
})

test('すべて解除したジャンルまたはバージョンでは該当なしとなる', () => {
  assert.deepEqual(filterSongs(songs, { ...createSongFilters(), genres: [] }, versions), [])
  assert.deepEqual(filterSongs(songs, { ...createSongFilters(), versions: [] }, versions), [])
})

test('楽曲名順は選択したフォルダの楽曲だけを返すこと', () => {
  // Given
  const filters = { ...createSongFilters(), nameFolders: ['A', 'NUMBER'] }

  // When
  const result = filterSongs(songs, filters, versions)

  // Then
  assert.deepEqual(result, [songs[0], songs[2], songs[3]])
})

test('楽曲名順をすべて解除した場合は該当なしとなること', () => {
  // Given
  const filters = { ...createSongFilters(), nameFolders: [] }

  // When
  const result = filterSongs(songs, filters, versions)

  // Then
  assert.deepEqual(result, [])
})
