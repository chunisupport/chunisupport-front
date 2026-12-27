import assert from 'node:assert/strict'
import test from 'node:test'
import type { PlayerRecordDTO, SongDTO, VersionDTO } from '../types/api'
import { resolveReleasedVersionFilterSelection } from './filterSelection'
import { toggleOverPowerTargetDifficulty } from './overPowerTargetDifficultyToggle'
import type { RandomSongCandidate, RandomSongLampFilter } from './randomSongSelector.ts'
import {
  aggregateRandomSongCandidateWeights,
  buildRandomSongCandidates,
  createChartConstsByLevelMap,
  createRandomSongCandidateKey,
  createRandomSongChartKey,
  createRandomSongRecordMap,
  drawRandomSongs,
  filterRandomSongCandidates,
  filterRandomSongCandidatesByFavorite,
  filterRandomSongCandidatesByRecord,
  formatRandomSongLevel,
  getRandomSongCompleteLevelWeightOptions,
  hasInvalidRandomSongWeightValue,
  parseOptionalRandomSongDecimal,
  parseRandomSongDrawCount,
  parseRandomSongWeightValue,
  parseRandomSongWeightValues,
  RANDOM_SONG_OP_TARGET_FILTER,
  resolveRandomSongLevelWeightEnabledState,
  resolveRandomSongRecordLamp,
  restoreRandomSongResults,
} from './randomSongSelector.ts'
import { MAX_SCORE } from './scoreRank.ts'

const versions: VersionDTO[] = [
  { id: 1, name: 'CHUNITHM', short_name: 'ORI', released_at: '2015-07-16' },
  { id: 2, name: 'CHUNITHM NEW', short_name: 'NEW', released_at: '2021-11-04' },
]

const createSong = (overrides: Partial<SongDTO>): SongDTO => ({
  id: 'song-a',
  title: 'Song A',
  reading: null,
  name_folder_code: 'NUMBER',
  artist: 'Artist',
  genre: 'POPS & ANIME',
  bpm: 180,
  release: '2021-11-04',
  official_idx: '1',
  jacket: null,
  maxop: 0,
  is_maxop_unknown: false,
  op_target_difficulty: 'MASTER',
  is_new: false,
  unlock_required: false,
  charts: {
    BASIC: { const: 3, is_const_unknown: false, notes: 300 },
    MASTER: { const: 13.7, is_const_unknown: false, notes: 1200 },
  },
  ...overrides,
})

const createCandidate = (overrides: Partial<RandomSongCandidate>): RandomSongCandidate => {
  const chartConst = overrides.chartConst ?? 13.7

  return {
    song: createSong({ id: 'song-a', title: 'Song A' }),
    difficulty: 'MASTER',
    chartConst,
    levelLabel: formatRandomSongLevel(chartConst),
    genre: 'POPS & ANIME',
    version: 'NEW',
    ...overrides,
  }
}

test('候補の重みを全体・難易度別・レベル別・譜面定数別に1回で集計する', () => {
  // Given
  const candidates = [
    createCandidate({ difficulty: 'MASTER', chartConst: 13.7 }),
    createCandidate({ difficulty: 'MASTER', chartConst: 14 }),
    createCandidate({ difficulty: 'ULTIMA', chartConst: 14 }),
  ]
  const weights = new Map<RandomSongCandidate, number | null>([
    [candidates[0], 2],
    [candidates[1], null],
    [candidates[2], 3],
  ])

  // When
  const result = aggregateRandomSongCandidateWeights(
    candidates,
    (candidate) => weights.get(candidate) ?? null
  )

  // Then
  assert.equal(result.total, 5)
  assert.equal(result.byDifficulty.get('MASTER'), 2)
  assert.equal(result.byDifficulty.get('ULTIMA'), 3)
  assert.equal(result.byLevel.get('13+'), 2)
  assert.equal(result.byLevel.get('14'), 3)
  assert.equal(result.byChartConst.get('13.7'), 2)
  assert.equal(result.byChartConst.get('14.0'), 3)
  assert.deepEqual([...result.invalidLevelLabels], ['14'])
})

const createRecord = (overrides: Partial<PlayerRecordDTO>): PlayerRecordDTO => ({
  is_played: true,
  is_op_target: false,
  updated_at: null,
  difficulty: 'MASTER',
  id: 'song-a',
  title: 'Song A',
  artist: 'Artist',
  const: 13.7,
  is_const_unknown: false,
  score: 1007500,
  rating: 15,
  overpower: 20,
  justice_count: null,
  overpower_percent: 100,
  img: 'https://example.com/jacket-a.png',
  clear_lamp: 'CLEAR',
  combo_lamp: null,
  full_chain: null,
  slot: null,
  ...overrides,
})

const allLampFilters: RandomSongLampFilter[] = [
  'AJC',
  'AJ',
  'FC',
  'CATASTROPHY',
  'ABSOLUTE',
  'BRAVE',
  'HARD',
  'CLEAR',
  'FAILED',
  'NONE',
]

test('楽曲一覧から譜面単位のランダム選曲候補を生成すること', () => {
  // Given: 複数難易度を持つ楽曲がある。
  const songs = [createSong({ id: 'song-a', title: 'Song A' })]

  // When: ランダム選曲候補を生成する。
  const candidates = buildRandomSongCandidates(songs, versions)

  // Then: 存在する譜面だけが候補になり、バージョンとレベル表記が付与される。
  assert.deepEqual(
    candidates.map((candidate) => ({
      title: candidate.song.title,
      difficulty: candidate.difficulty,
      levelLabel: candidate.levelLabel,
      version: candidate.version,
    })),
    [
      { title: 'Song A', difficulty: 'BASIC', levelLabel: '3', version: 'NEW' },
      { title: 'Song A', difficulty: 'MASTER', levelLabel: '13+', version: 'NEW' },
    ]
  )
})

/** 5難易度を持つ楽曲から各通常譜面の候補が過不足なく生成されることを検証する。 */
test('5難易度を持つ楽曲から通常譜面だけを1件ずつ候補にすること', () => {
  // Given: 通常譜面が5難易度すべて揃った楽曲がある。
  const song = createSong({
    charts: {
      BASIC: { const: 3, is_const_unknown: false, notes: 300 },
      ADVANCED: { const: 6, is_const_unknown: false, notes: 500 },
      EXPERT: { const: 10, is_const_unknown: false, notes: 800 },
      MASTER: { const: 13.7, is_const_unknown: false, notes: 1200 },
      ULTIMA: { const: 14.5, is_const_unknown: false, notes: 1400 },
    },
  })

  // When: 楽曲から譜面単位の候補を生成する。
  const candidates = buildRandomSongCandidates([song], versions)

  // Then: 通常5難易度の譜面だけが、それぞれの定数で1件ずつ候補になる。
  assert.deepEqual(
    candidates.map((candidate) => ({
      difficulty: candidate.difficulty,
      chartConst: candidate.chartConst,
    })),
    [
      { difficulty: 'BASIC', chartConst: 3 },
      { difficulty: 'ADVANCED', chartConst: 6 },
      { difficulty: 'EXPERT', chartConst: 10 },
      { difficulty: 'MASTER', chartConst: 13.7 },
      { difficulty: 'ULTIMA', chartConst: 14.5 },
    ]
  )
})

test('難易度・ジャンル・バージョン・譜面定数で候補を絞り込むこと', () => {
  // Given: 条件が異なる候補がある。
  const candidates = [
    createCandidate({
      difficulty: 'MASTER',
      genre: 'POPS & ANIME',
      version: 'NEW',
      chartConst: 13.7,
    }),
    createCandidate({
      difficulty: 'EXPERT',
      genre: 'POPS & ANIME',
      version: 'NEW',
      chartConst: 13.7,
    }),
    createCandidate({ genre: 'niconico', version: 'NEW', chartConst: 13.7 }),
    createCandidate({ chartConst: 12.9 }),
    createCandidate({ chartConst: 13 }),
    createCandidate({ chartConst: 14 }),
    createCandidate({ chartConst: 14.1 }),
    createCandidate({
      difficulty: 'ULTIMA',
      genre: 'POPS & ANIME',
      version: 'VERSE',
      chartConst: 13.7,
    }),
  ]

  // When: 条件で絞り込む。
  const filtered = filterRandomSongCandidates(candidates, {
    difficulties: ['MASTER', 'ULTIMA'],
    genres: ['POPS & ANIME'],
    versions: ['NEW'],
    nameFolders: null,
    minConst: 13,
    maxConst: 14,
  })

  // Then: すべての条件に一致した候補だけが残る。
  assert.deepEqual(
    filtered.map((candidate) => ({
      difficulty: candidate.difficulty,
      chartConst: candidate.chartConst,
    })),
    [
      { difficulty: 'MASTER', chartConst: 13.7 },
      { difficulty: 'MASTER', chartConst: 13 },
      { difficulty: 'MASTER', chartConst: 14 },
    ]
  )
})

test('全バージョン選択ではバージョン不明の候補を残し、絞り込むと除外すること', () => {
  // Given: 配信日のある候補と、バージョン不明の候補がある。
  const candidates = [
    createCandidate({ version: 'NEW' }),
    createCandidate({
      version: '不明',
      song: createSong({ id: 'unknown-release', release: null }),
    }),
  ]
  const baseFilter = {
    difficulties: ['MASTER' as const],
    genres: ['POPS & ANIME'],
    nameFolders: null,
    minConst: null,
    maxConst: null,
  }

  // When: 全選択と一部選択で絞り込む。
  const allSelected = filterRandomSongCandidates(candidates, { ...baseFilter, versions: null })
  const narrowed = filterRandomSongCandidates(candidates, { ...baseFilter, versions: ['NEW'] })
  const cleared = filterRandomSongCandidates(candidates, { ...baseFilter, versions: [] })

  // Then: 全選択は不明を残し、一部選択と全解除は不明を残さない。全解除は候補を残さない。
  assert.deepEqual(
    allSelected.map((candidate) => candidate.version),
    ['NEW', '不明']
  )
  assert.deepEqual(
    narrowed.map((candidate) => candidate.version),
    ['NEW']
  )
  assert.deepEqual(cleared, [])
})

test('ランダム選曲候補を楽曲名順で絞り込むこと', () => {
  // Given: 楽曲名順フォルダが異なる楽曲の候補がある。
  const candidates = [
    createCandidate({ song: createSong({ id: 'song-a', name_folder_code: 'A' }) }),
    createCandidate({ song: createSong({ id: 'song-ka', name_folder_code: 'KA' }) }),
  ]
  const filter = {
    difficulties: ['MASTER' as const],
    genres: ['POPS & ANIME'],
    versions: ['NEW'],
    minConst: null,
    maxConst: null,
  }

  // When: 楽曲名順を指定した場合と全選択の場合で絞り込む。
  const selected = filterRandomSongCandidates(candidates, { ...filter, nameFolders: ['KA'] })
  const all = filterRandomSongCandidates(candidates, { ...filter, nameFolders: null })

  // Then: 指定時は対象フォルダだけ、全選択時はすべての候補が残る。
  assert.deepEqual(
    selected.map((candidate) => candidate.song.id),
    ['song-ka']
  )
  assert.equal(all.length, 2)
})

test('お気に入りからランダムではお気に入り楽曲の全譜面だけを残すこと', () => {
  // Given: お気に入り楽曲と未登録楽曲の譜面候補がある。
  const candidates = [
    createCandidate({
      song: createSong({ id: 'favorite-song', title: 'Favorite Song' }),
      difficulty: 'EXPERT',
    }),
    createCandidate({
      song: createSong({ id: 'favorite-song', title: 'Favorite Song' }),
      difficulty: 'MASTER',
    }),
    createCandidate({
      song: createSong({ id: 'other-song', title: 'Other Song' }),
      difficulty: 'MASTER',
    }),
  ]

  // When: お気に入り楽曲だけに絞り込む。
  const filtered = filterRandomSongCandidatesByFavorite(
    candidates,
    new Set(['favorite-song']),
    true
  )

  // Then: お気に入り楽曲に属する譜面だけが残る。
  assert.deepEqual(
    filtered.map((candidate) => `${candidate.song.id}:${candidate.difficulty}`),
    ['favorite-song:EXPERT', 'favorite-song:MASTER']
  )
})

/** お気に入り未登録時に絞り込みを有効にすると候補が空になることを検証する。 */
test('お気に入りが0件でお気に入りからランダムが有効なら候補を残さないこと', () => {
  // Given: 譜面候補はあるが、お気に入り楽曲は登録されていない。
  const candidates = [createCandidate({})]
  const favoriteSongIds = new Set<string>()

  // When: お気に入り楽曲だけに絞り込む。
  const filtered = filterRandomSongCandidatesByFavorite(candidates, favoriteSongIds, true)

  // Then: 候補が空になる。
  assert.deepEqual(filtered, [])
})

/** お気に入り絞り込みが無効な場合に元の候補配列をそのまま返すことを検証する。 */
test('お気に入りからランダムが無効なら元の候補配列をそのまま返すこと', () => {
  // Given: お気に入り楽曲と未登録楽曲の譜面候補がある。
  const candidates = [
    createCandidate({ song: createSong({ id: 'favorite-song' }) }),
    createCandidate({ song: createSong({ id: 'other-song' }) }),
  ]

  // When: お気に入り絞り込みを無効にする。
  const filtered = filterRandomSongCandidatesByFavorite(
    candidates,
    new Set(['favorite-song']),
    false
  )

  // Then: コピーせず、すべての候補を含む元の配列を返す。
  assert.equal(filtered, candidates)
})

test('OP対象の難易度絞り込みでは曲ごとのOP対象譜面だけを残すこと', () => {
  // Given: MASTERとULTIMAのどちらがOP対象か異なる候補がある。
  const candidates = [
    createCandidate({
      song: createSong({
        id: 'song-a',
        title: 'Song A',
        op_target_difficulty: 'ULTIMA',
      }),
      difficulty: 'MASTER',
      chartConst: 14,
    }),
    createCandidate({
      song: createSong({
        id: 'song-a',
        title: 'Song A',
        op_target_difficulty: 'ULTIMA',
      }),
      difficulty: 'ULTIMA',
      chartConst: 15,
    }),
    createCandidate({
      song: createSong({
        id: 'song-b',
        title: 'Song B',
        op_target_difficulty: 'MASTER',
      }),
      difficulty: 'MASTER',
      chartConst: 13.7,
    }),
  ]

  // When: OP対象だけに絞り込む。
  const filtered = filterRandomSongCandidates(candidates, {
    difficulties: [RANDOM_SONG_OP_TARGET_FILTER],
    genres: ['POPS & ANIME'],
    versions: ['NEW'],
    nameFolders: null,
    minConst: null,
    maxConst: null,
  })

  // Then: 楽曲ごとのOP対象難易度に一致する候補だけが残る。
  assert.deepEqual(
    filtered.map((candidate) => `${candidate.song.id}:${candidate.difficulty}`),
    ['song-a:ULTIMA', 'song-b:MASTER']
  )
})

test('OP対象の難易度絞り込みは通常難易度と排他選択にすること', () => {
  // Given: 通常難易度が複数選択されている。
  const selectedDifficulties = ['MASTER', 'ULTIMA'] as const

  // When: OP対象を選択し、その後通常難易度を選び直す。
  const opTargetSelected = toggleOverPowerTargetDifficulty(
    selectedDifficulties,
    RANDOM_SONG_OP_TARGET_FILTER
  )
  const masterSelected = toggleOverPowerTargetDifficulty(opTargetSelected, 'MASTER')

  // Then: OP対象は単独選択になり、通常難易度を選ぶとOP対象が外れる。
  assert.deepEqual(opTargetSelected, [RANDOM_SONG_OP_TARGET_FILTER])
  assert.deepEqual(masterSelected, ['MASTER'])
})

test('重み付き抽選は重み0の候補を除外し重複なしで選ぶこと', () => {
  // Given: 難易度重みが異なる候補がある。
  const candidates = [
    createCandidate({
      song: createSong({ id: 'song-a', title: 'Song A' }),
      difficulty: 'MASTER',
    }),
    createCandidate({
      song: createSong({ id: 'song-b', title: 'Song B' }),
      difficulty: 'EXPERT',
    }),
    createCandidate({
      song: createSong({ id: 'song-c', title: 'Song C' }),
      difficulty: 'ULTIMA',
    }),
  ]

  // When: EXPERT を重み0にして2曲抽選する。
  const selected = drawRandomSongs(candidates, 2, { difficultyWeights: { EXPERT: 0 } }, () => 0)

  // Then: 重み0の候補は選ばれず、同じ候補も重複しない。
  assert.deepEqual(
    selected.map((candidate) => candidate.song.id),
    ['song-a', 'song-c']
  )
})

test('定数別の倍率0は小数点以下1桁で判定して抽選対象から除外すること', () => {
  // Given: 同じ難易度で譜面定数だけが異なる候補がある。
  const candidates = [
    createCandidate({
      song: createSong({ id: 'song-a', title: 'Song A' }),
      difficulty: 'MASTER',
      chartConst: 13.79,
    }),
    createCandidate({
      song: createSong({ id: 'song-b', title: 'Song B' }),
      difficulty: 'MASTER',
      chartConst: 14.5,
    }),
  ]

  // When: 小数点以下1桁へ切り捨てた13.7の倍率だけを0にして抽選する。
  const selected = drawRandomSongs(candidates, 1, { constWeights: { '13.7': 0 } }, () => 0)

  // Then: 倍率0の定数は抽選対象から外れる。
  assert.deepEqual(
    selected.map((candidate) => candidate.song.id),
    ['song-b']
  )
})

/** 各倍率の積でのみ区間が決まる固定乱数で抽選を検証する。 */
test('難易度倍率と定数倍率の積によって当選先が変わること', () => {
  // Given: 積では重み6対1、片方だけなら2対1または3対1となる候補。
  const candidates = [
    createCandidate({
      song: createSong({ id: 'weighted' }),
      difficulty: 'MASTER',
      chartConst: 13.7,
    }),
    createCandidate({ song: createSong({ id: 'ordinary' }), difficulty: 'ULTIMA', chartConst: 14 }),
  ]

  // When: 積の抽選区間内だが、片方だけの区間外となる乱数で抽選する。
  const selected = drawRandomSongs(
    candidates,
    1,
    {
      difficultyWeights: { MASTER: 2 },
      constWeights: { '13.7': 3 },
    },
    () => 0.8
  )

  // Then: 両倍率を掛けた候補が当選する（加算の重み5対2でも当選しない）。
  assert.deepEqual(
    selected.map((candidate) => candidate.song.id),
    ['weighted']
  )
})

test('重みの合計がオーバーフローする倍率設定は抽選前に拒否すること', () => {
  // Given: 個別には有限だが合計がInfinityになる候補がある。
  const candidates = [createCandidate({}), createCandidate({})]
  let randomCalled = false

  // When / Then: 抽選を実行せず、明示的なエラーにする。
  assert.throws(
    () =>
      drawRandomSongs(candidates, 1, { difficultyWeights: { MASTER: 1e308 } }, () => {
        randomCalled = true
        return 0.25
      }),
    RangeError
  )
  assert.equal(randomCalled, false)
})

test('難易度倍率と定数倍率の積がオーバーフローする設定は拒否すること', () => {
  // Given: 倍率の積がInfinityになる候補がある。
  const candidates = [createCandidate({})]

  // When / Then: 末尾の候補を返さず、明示的なエラーにする。
  assert.throws(
    () =>
      drawRandomSongs(
        candidates,
        1,
        { difficultyWeights: { MASTER: 1e308 }, constWeights: { '13.7': 2 } },
        () => 0.25
      ),
    RangeError
  )
})

test('通常の倍率の確率分布と0重み除外を維持すること', () => {
  // Given: 重み0、0.5、1、2の候補がある。
  const candidates = ['BASIC', 'EXPERT', 'MASTER', 'ULTIMA'].map((difficulty) =>
    createCandidate({ difficulty: difficulty as RandomSongCandidate['difficulty'] })
  )
  const weight = { difficultyWeights: { BASIC: 0, EXPERT: 0.5, MASTER: 1, ULTIMA: 2 } }

  // When: 各確率区間の内側の乱数で抽選する。
  const selected = [0, 0.1, 0.2, 0.4, 0.5, 0.9].map(
    (random) => drawRandomSongs(candidates, 1, weight, () => random)[0].difficulty
  )

  // Then: 1:2:4の区間に従い、0重みは選ばれない。
  assert.deepEqual(selected, ['EXPERT', 'EXPERT', 'MASTER', 'MASTER', 'ULTIMA', 'ULTIMA'])
})

test('大きな倍率でも重み合計が有限なら抽選できること', () => {
  // Given: 倍率は大きいが、合計は数値の上限内に収まる。
  const candidates = [createCandidate({}), createCandidate({})]

  // When: 同じ重みの前半・後半の区間で抽選する。
  const first = drawRandomSongs(candidates, 1, { difficultyWeights: { MASTER: 1e307 } }, () => 0.25)
  const last = drawRandomSongs(candidates, 1, { difficultyWeights: { MASTER: 1e307 } }, () => 0.75)

  // Then: 大きな倍率を一律に拒否せず、両候補を選択できる。
  assert.equal(first[0], candidates[0])
  assert.equal(last[0], candidates[1])
})

test('レベル内の全譜面定数を含む場合だけレベル別重み設定の対象にすること', () => {
  // Given: 13と13+にそれぞれ複数の譜面定数がある。
  const allCandidates = [
    createCandidate({ chartConst: 13 }),
    createCandidate({ chartConst: 13.4 }),
    createCandidate({ chartConst: 13.5 }),
    createCandidate({ chartConst: 13.8 }),
  ]

  // When: 13は全定数、13+は一部の定数だけを絞り込み結果に含める。
  const allChartConstsByLevel = createChartConstsByLevelMap(allCandidates)
  const options = getRandomSongCompleteLevelWeightOptions(allChartConstsByLevel, [
    allCandidates[0],
    allCandidates[1],
    allCandidates[2],
  ])

  // Then: 全定数が残る13だけを一括設定できる。
  assert.deepEqual(options, [{ levelLabel: '13', chartConsts: ['13.0', '13.4'] }])
})

test('候補が空の場合はレベル別重み設定の対象を返さないこと', () => {
  // Given: 絞り込み前後とも候補がない。
  const allChartConstsByLevel = createChartConstsByLevelMap([])

  // When: 一括設定できるレベルを取得する。
  const options = getRandomSongCompleteLevelWeightOptions(allChartConstsByLevel, [])

  // Then: 対象レベルは空になる。
  assert.deepEqual(options, [])
})

test('全レベルの全譜面定数が残る場合はレベル順で一括設定の対象にすること', () => {
  // Given: 13と13+の境界を含む全候補がある。
  const allCandidates = [
    createCandidate({ chartConst: 13 }),
    createCandidate({ chartConst: 13.4 }),
    createCandidate({ chartConst: 13.5 }),
    createCandidate({ chartConst: 13.9 }),
  ]
  const allChartConstsByLevel = createChartConstsByLevelMap(allCandidates)

  // When: 全候補が絞り込み後にも残る。
  const options = getRandomSongCompleteLevelWeightOptions(allChartConstsByLevel, allCandidates)

  // Then: 13が13+より前に並び、両レベルを一括設定できる。
  assert.deepEqual(options, [
    { levelLabel: '13', chartConsts: ['13.0', '13.4'] },
    { levelLabel: '13+', chartConsts: ['13.5', '13.9'] },
  ])
})

test('レベル内の譜面定数の有効状態を3段階で判定すること', () => {
  // Given: すべて有効、一部有効、すべて無効の設定がある。
  const chartConsts = ['13.0', '13.4']

  // When: 各設定の有効状態を判定する。
  const enabled = resolveRandomSongLevelWeightEnabledState(chartConsts, {})
  const mixed = resolveRandomSongLevelWeightEnabledState(chartConsts, { '13.4': false })
  const disabled = resolveRandomSongLevelWeightEnabledState(chartConsts, {
    '13.0': false,
    '13.4': false,
  })

  // Then: カード表示に使う3状態を返す。
  assert.equal(enabled, 'enabled')
  assert.equal(mixed, 'mixed')
  assert.equal(disabled, 'disabled')
})

test('抽選数が候補数を超える場合は候補数までに制限すること', () => {
  // Given: 候補が1件だけある。
  const candidates = [createCandidate({ song: createSong({ id: 'song-a' }) })]

  // When: 候補数より多い件数を抽選する。
  const selected = drawRandomSongs(candidates, 10, {}, () => 0.5)

  // Then: 候補数までの結果になる。
  assert.equal(selected.length, 1)
})

test('ランダム選曲の入力値を抽選条件へ変換すること', () => {
  // Given: 曲数、任意の小数、倍率の入力値がある。
  const weights = { MASTER: '2', ULTIMA: '0,5' }

  // When: 入力文字列を抽選条件へ変換する。
  const count = parseRandomSongDrawCount('3')
  const emptyConst = parseOptionalRandomSongDecimal('')
  const decimalConst = parseOptionalRandomSongDecimal('12,5')
  const invalidConst = parseOptionalRandomSongDecimal('abc')
  const parsedWeights = parseRandomSongWeightValues(weights)

  // Then: 有効な入力値だけが数値として扱われる。
  assert.equal(count, 3)
  assert.equal(emptyConst, null)
  assert.equal(decimalConst, 12.5)
  assert.equal(invalidConst, null)
  assert.deepEqual(parsedWeights, { MASTER: 2, ULTIMA: 0.5 })
})

test('ランダム選曲の入力値が無効な場合は検出すること', () => {
  // Given: 曲数と倍率に無効な入力値がある。
  const weights = { MASTER: '1', ULTIMA: '-1' }

  // When: 入力値の妥当性を判定する。
  const count = parseRandomSongDrawCount('0')
  const hasInvalidWeight = hasInvalidRandomSongWeightValue(weights)

  // Then: 無効な曲数と倍率が検出される。
  assert.equal(count, null)
  assert.equal(hasInvalidWeight, true)
})

test('保存済み選曲結果の復元を行うこと', () => {
  // Given: 保存済みの譜面キーがある。
  const candidates = [
    createCandidate({ song: createSong({ id: 'song-a', title: 'Song A' }) }),
    createCandidate({ song: createSong({ id: 'song-b', title: 'Song B' }) }),
  ]
  const storedKeys = [createRandomSongCandidateKey(candidates[1]), 'missing:MASTER']

  // When: 保存済みキーから結果を復元する。
  const restored = restoreRandomSongResults(candidates, storedKeys)

  // Then: 存在する候補だけが復元される。
  assert.deepEqual(
    restored.map((candidate) => candidate.song.id),
    ['song-b']
  )
})

test('自分のレコード条件でプレイ状況とスコアを絞り込むこと', () => {
  // Given: プレイ済み、未プレイ、低スコアの候補がある。
  const candidates = [
    createCandidate({ song: createSong({ id: 'song-a', title: 'Song A' }) }),
    createCandidate({ song: createSong({ id: 'song-b', title: 'Song B' }) }),
    createCandidate({ song: createSong({ id: 'song-c', title: 'Song C' }) }),
  ]
  const records = createRandomSongRecordMap([
    createRecord({ id: 'song-a', score: 1008000 }),
    createRecord({ id: 'song-b', score: 995000 }),
  ])

  // When: プレイ済みかつスコア100万以上に絞り込む。
  const filtered = filterRandomSongCandidatesByRecord(candidates, records, new Set(), {
    playStatus: 'played',
    bestFrame: 'all',
    minScore: 1000000,
    maxScore: null,
    lamps: allLampFilters,
  })

  // Then: 条件を満たすプレイ済み候補だけが残る。
  assert.deepEqual(
    filtered.map((candidate) => candidate.song.id),
    ['song-a']
  )
})

test('自分のレコード条件でスコア上限を指定した場合は未プレイを0点として残すこと', () => {
  // Given: 未プレイ候補とスコア上限内のプレイ済み候補がある。
  const candidates = [
    createCandidate({ song: createSong({ id: 'song-a', title: 'Song A' }) }),
    createCandidate({ song: createSong({ id: 'song-b', title: 'Song B' }) }),
  ]
  const records = createRandomSongRecordMap([createRecord({ id: 'song-b', score: 995000 })])

  // When: プレイ状況はすべてのまま、スコア10点以下に絞り込む。
  const filtered = filterRandomSongCandidatesByRecord(candidates, records, new Set(), {
    playStatus: 'all',
    bestFrame: 'all',
    minScore: null,
    maxScore: 10,
    lamps: allLampFilters,
  })

  // Then: 未プレイ候補が0点として扱われて残る。
  assert.deepEqual(
    filtered.map((candidate) => candidate.song.id),
    ['song-a']
  )
})

test('自分のレコード条件で未プレイ指定時はスコア上限を指定しても未プレイ候補を残すこと', () => {
  // Given: 未プレイ候補とスコア上限内のプレイ済み候補がある。
  const candidates = [
    createCandidate({ song: createSong({ id: 'song-a', title: 'Song A' }) }),
    createCandidate({ song: createSong({ id: 'song-b', title: 'Song B' }) }),
  ]
  const records = createRandomSongRecordMap([createRecord({ id: 'song-b', score: 995000 })])

  // When: 未プレイのみ、かつスコア999,999以下に絞り込む。
  const filtered = filterRandomSongCandidatesByRecord(candidates, records, new Set(), {
    playStatus: 'unplayed',
    bestFrame: 'all',
    minScore: null,
    maxScore: 999999,
    lamps: allLampFilters,
  })

  // Then: スコアを持たない未プレイ候補が残る。
  assert.deepEqual(
    filtered.map((candidate) => candidate.song.id),
    ['song-a']
  )
})

test('自分のレコード条件でベスト枠のみを絞り込むこと', () => {
  // Given: ベスト枠に含まれる候補と含まれない候補がある。
  const candidates = [
    createCandidate({ song: createSong({ id: 'song-a', title: 'Song A' }) }),
    createCandidate({ song: createSong({ id: 'song-b', title: 'Song B' }) }),
  ]
  const records = createRandomSongRecordMap([
    createRecord({ id: 'song-a' }),
    createRecord({ id: 'song-b' }),
  ])
  const bestChartKeys = new Set([createRandomSongChartKey('song-b', 'MASTER')])

  // When: ベスト枠のみで絞り込む。
  const filtered = filterRandomSongCandidatesByRecord(candidates, records, bestChartKeys, {
    playStatus: 'all',
    bestFrame: 'only',
    minScore: null,
    maxScore: null,
    lamps: allLampFilters,
  })

  // Then: ベスト枠の候補だけが残る。
  assert.deepEqual(
    filtered.map((candidate) => candidate.song.id),
    ['song-b']
  )
})

test('自分のレコード条件でランプを絞り込むこと', () => {
  // Given: ランプが異なる候補がある。
  const candidates = [
    createCandidate({ song: createSong({ id: 'song-a', title: 'Song A' }) }),
    createCandidate({ song: createSong({ id: 'song-b', title: 'Song B' }) }),
    createCandidate({ song: createSong({ id: 'song-c', title: 'Song C' }) }),
  ]
  const records = createRandomSongRecordMap([
    createRecord({
      id: 'song-a',
      combo_lamp: 'ALL JUSTICE',
      justice_count: 0,
      score: MAX_SCORE,
    }),
    createRecord({ id: 'song-b', combo_lamp: 'FULL COMBO' }),
    createRecord({ id: 'song-c', clear_lamp: 'HARD' }),
  ])

  // When: AJC と FC のみに絞り込む。
  const filtered = filterRandomSongCandidatesByRecord(candidates, records, new Set(), {
    playStatus: 'all',
    bestFrame: 'all',
    minScore: null,
    maxScore: null,
    lamps: ['AJC', 'FC'],
  })

  // Then: 対応するランプの候補だけが残る。
  assert.deepEqual(
    filtered.map((candidate) => candidate.song.id),
    ['song-a', 'song-b']
  )
})

test('AJC判定はJ数0ではなく理論値スコアを基準にすること', () => {
  // Given: J数0のALL JUSTICEで、理論値と理論値未満のレコードがある。
  const theoreticalRecord = createRecord({
    combo_lamp: 'ALL JUSTICE',
    justice_count: 0,
    score: MAX_SCORE,
  })
  const belowTheoreticalRecord = createRecord({
    combo_lamp: 'ALL JUSTICE',
    justice_count: 0,
    score: MAX_SCORE - 1,
  })

  // When: ランダム選曲用の代表ランプへ変換する。
  const theoreticalLamp = resolveRandomSongRecordLamp(theoreticalRecord)
  const belowTheoreticalLamp = resolveRandomSongRecordLamp(belowTheoreticalRecord)

  // Then: 理論値だけがAJCになり、J数0でも理論値未満ならAJになる。
  assert.equal(theoreticalLamp, 'AJC')
  assert.equal(belowTheoreticalLamp, 'AJ')
})

test('公開済みの全バージョン選択では未公開バージョンを抽選候補から除外すること', () => {
  // Given: 候補のバージョン名は未公開分を含むマスタで解決されている。
  const candidates = [
    createCandidate({ version: 'NEW' }),
    createCandidate({ version: 'FUTURE' }),
    createCandidate({ version: '不明', song: createSong({ id: 'unknown', release: null }) }),
  ]

  // When: 画面と同じく公開済み選択肢から全選択の判定条件を作る。
  const filtered = filterRandomSongCandidates(candidates, {
    difficulties: ['MASTER'],
    genres: ['POPS & ANIME'],
    versions: resolveReleasedVersionFilterSelection(null, ['NEW']),
    nameFolders: null,
    minConst: null,
    maxConst: null,
  })

  // Then
  assert.deepEqual(
    filtered.map((candidate) => candidate.version),
    ['NEW', '不明']
  )
})

test('選曲数は1を有効として受け付けること', () => {
  // Given: 最小の有効な選曲数がある。
  const value = '1'

  // When: 選曲数へ変換する。
  const result = parseRandomSongDrawCount(value)

  // Then: 1が有効な選曲数として返る。
  assert.equal(result, 1)
})

test('倍率0は有効な重みとして受け付けること', () => {
  // Given: 倍率0の入力値がある。
  const values = { MASTER: '0' }

  // When: 倍率入力を数値へ変換する。
  const result = parseRandomSongWeightValues(values)

  // Then: 0が有効な倍率として残る。
  assert.deepEqual(result, { MASTER: 0 })
})

test('すべての倍率が有効なら無効値なしと判定すること', () => {
  // Given: 有効な倍率だけの入力値がある。
  const values = { MASTER: '1', ULTIMA: '2' }

  // When: 無効値の有無を判定する。
  const result = hasInvalidRandomSongWeightValue(values)

  // Then: 無効値なしになる。
  assert.equal(result, false)
})

test('選択済みの通常難易度を外すときは残りの選択を維持すること', () => {
  // Given: 通常難易度が複数選択されている。
  const current: ('MASTER' | 'EXPERT')[] = ['MASTER', 'EXPERT']

  // When: 選択済みのMASTERを切り替える。
  const result = toggleOverPowerTargetDifficulty(current, 'MASTER')

  // Then: MASTERだけが外れてEXPERTが残る。
  assert.deepEqual(result, ['EXPERT'])
})

test('スコア下限と同点のレコードを除外しないこと', () => {
  // Given: 下限と同点のプレイ済み候補がある。
  const candidates = [createCandidate({ song: createSong({ id: 'song-a' }) })]
  const records = createRandomSongRecordMap([createRecord({ id: 'song-a', score: 1000000 })])

  // When: 下限1000000で絞り込む。
  const filtered = filterRandomSongCandidatesByRecord(candidates, records, new Set(), {
    playStatus: 'all',
    bestFrame: 'all',
    minScore: 1000000,
    maxScore: null,
    lamps: allLampFilters,
  })

  // Then: 同点の候補が残る。
  assert.deepEqual(
    filtered.map((candidate) => candidate.song.id),
    ['song-a']
  )
})

test('重み0の候補があっても抽選数を水増ししないこと', () => {
  // Given: 有効1件と重み0が1件の候補がある。
  const candidates = [
    createCandidate({ song: createSong({ id: 'song-a' }), difficulty: 'MASTER' }),
    createCandidate({ song: createSong({ id: 'song-b' }), difficulty: 'EXPERT' }),
  ]

  // When: 2件抽選する。
  const selected = drawRandomSongs(candidates, 2, { difficultyWeights: { EXPERT: 0 } }, () => 0)

  // Then: 有効候補だけが選ばれる。
  assert.deepEqual(
    selected.map((candidate) => candidate.song.id),
    ['song-a']
  )
})

test('乱数が上限でも末尾候補を選んで抽選できること', () => {
  // Given: 候補が2件ある。
  const candidates = [
    createCandidate({ song: createSong({ id: 'song-a' }) }),
    createCandidate({ song: createSong({ id: 'song-b' }) }),
  ]

  // When: 上限の乱数で1件抽選する。
  const selected = drawRandomSongs(candidates, 1, {}, () => 1)

  // Then: 末尾候補が選ばれる。
  assert.deepEqual(
    selected.map((candidate) => candidate.song.id),
    ['song-b']
  )
})

test('倍率入力で空文字・空白のみはnullになり、明示的な0は0として受理されること', () => {
  // Given / When / Then
  assert.equal(parseRandomSongWeightValue(''), null)
  assert.equal(parseRandomSongWeightValue('   '), null)
  assert.equal(parseRandomSongWeightValue('0'), 0)
  assert.equal(parseRandomSongWeightValue('0.0'), 0)
  assert.equal(parseRandomSongWeightValue(' 0 '), 0)
  assert.equal(parseRandomSongDrawCount(''), null)
  assert.equal(parseRandomSongDrawCount('   '), null)
})

test('倍率入力Mapに空文字・空白のみが含まれる場合は無効値として検出し、変換結果から除外すること', () => {
  // Given
  const emptyValues = { MASTER: '', ULTIMA: '1' }
  const whitespaceValues = { MASTER: '   ', ULTIMA: '0' }

  // When & Then
  assert.equal(hasInvalidRandomSongWeightValue(emptyValues), true)
  assert.equal(hasInvalidRandomSongWeightValue(whitespaceValues), true)
  assert.deepEqual(parseRandomSongWeightValues(emptyValues), { ULTIMA: 1 })
  assert.deepEqual(parseRandomSongWeightValues(whitespaceValues), { ULTIMA: 0 })
})
