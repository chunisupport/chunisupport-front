import assert from 'node:assert/strict'
import test from 'node:test'
import type { ChartDTO, GoalDTO, MasterDataDTO, PlayerRecordDTO, SongDTO } from '../../../types/api'
import { getRainbowRequiredDifficulties } from '../../../utils/goalRainbowCharts'
import { calculateRainbowGoalProgress, filterRainbowTargetSongs } from './goalRainbow'

const CHART = { const: 1 } as ChartDTO
const MASTER_DATA = {
  genres: [
    { id: 1, name: 'POPS' },
    { id: 2, name: 'GAME' },
  ],
} as MasterDataDTO
const VERSIONS = [
  { id: 1, name: 'A', short_name: 'A', released_at: '2024-01-01' },
  { id: 2, name: 'B', short_name: 'B', released_at: '2025-01-01' },
]

/**
 * 虹枠目標テスト用の楽曲を作る。
 *
 * @param overrides - テストごとに差し替える楽曲項目。
 * @returns 虹枠判定に使う楽曲。
 */
const createSong = (overrides: Partial<SongDTO> = {}): SongDTO => ({
  id: 'song-1',
  title: 'Song',
  reading: null,
  name_folder_code: 'NUMBER',
  artist: 'Artist',
  genre: 'POPS',
  bpm: null,
  release: '2024-01-01',
  jacket: null,
  maxop: 0,
  is_maxop_unknown: false,
  op_target_difficulty: null,
  is_new: false,
  unlock_required: false,
  charts: {
    BASIC: CHART,
    ADVANCED: CHART,
    EXPERT: CHART,
    MASTER: CHART,
  },
  ...overrides,
})

/**
 * 虹枠目標テスト用のレコードを作る。
 *
 * @param songId - 楽曲ID。
 * @param difficulty - 難易度。
 * @param comboLamp - コンボランプ。
 * @returns 虹枠判定に使うプレイヤーレコード。
 */
const createRecord = (
  songId: string,
  difficulty: PlayerRecordDTO['difficulty'],
  comboLamp: PlayerRecordDTO['combo_lamp']
): PlayerRecordDTO =>
  ({
    id: songId,
    difficulty,
    combo_lamp: comboLamp,
  }) as PlayerRecordDTO

const createGoal = (params: GoalDTO['achievement_params']): GoalDTO => ({
  id: 1,
  group_id: null,
  title: '虹枠',
  achievement_type: 'rainbow_count',
  achievement_params: params,
  attributes: {},
  invert_value: false,
  invert_percentage: false,
  gauge_start: 0,
  apply_gauge_start_to_percentage: false,
  sort_order: 1,
  created_at: '2026-01-01',
})

test('BASICからMASTERが揃いジャンルとバージョンに一致する楽曲だけを対象にする', () => {
  // Given
  const missingBasic = createSong({
    id: 'missing',
    charts: { ADVANCED: CHART, EXPERT: CHART, MASTER: CHART },
  })
  const wrongGenre = createSong({ id: 'genre', genre: 'GAME' })
  const wrongVersion = createSong({ id: 'version', release: '2025-01-01' })

  // When
  const result = filterRainbowTargetSongs(
    [createSong(), missingBasic, wrongGenre, wrongVersion],
    { genre: 1, ver: 1 },
    MASTER_DATA,
    VERSIONS
  )

  // Then
  assert.deepEqual(
    result.map((song) => song.id),
    ['song-1']
  )
})

test('必要曲数が0の目標は、対象曲があれば達成率100%、なければ0%になること', () => {
  // Given
  const goal = createGoal({ percent: 0 })

  // When
  const withTarget = calculateRainbowGoalProgress(goal, [createSong()], [])
  const withoutTarget = calculateRainbowGoalProgress(goal, [], [])

  // Then
  assert.deepEqual([withTarget.percent, withTarget.achieved], [100, true])
  assert.deepEqual([withoutTarget.percent, withoutTarget.achieved], [0, false])
})

test('楽曲名順を指定した虹枠目標は対象フォルダの楽曲だけを対象にする', () => {
  // Given
  const aSong = createSong({ id: 'a', name_folder_code: 'A' })
  const kaSong = createSong({ id: 'ka', name_folder_code: 'KA' })
  const numberSong = createSong({ id: 'number', name_folder_code: 'NUMBER' })

  // When
  const result = filterRainbowTargetSongs(
    [aSong, kaSong, numberSong],
    { name_folder: ['A', 'NUMBER'] },
    MASTER_DATA,
    VERSIONS
  )

  // Then
  assert.deepEqual(
    result.map((song) => song.id),
    ['a', 'number']
  )
})

test('楽曲名順が空配列の虹枠目標は対象楽曲なしとして扱う', () => {
  // Given
  const song = createSong({ name_folder_code: 'A' })

  // When
  const result = filterRainbowTargetSongs([song], { name_folder: [] }, MASTER_DATA, VERSIONS)

  // Then
  assert.deepEqual(result, [])
})

test('ULTIMAが存在する楽曲ではULTIMAも必須難易度に含める', () => {
  // Given
  const song = createSong({ charts: { ...createSong().charts, ULTIMA: CHART } })

  // When
  const result = getRainbowRequiredDifficulties(song)

  // Then
  assert.deepEqual(result, ['BASIC', 'ADVANCED', 'EXPERT', 'MASTER', 'ULTIMA'])
})

test('必須譜面がすべてAJの楽曲だけを虹枠達成数へ数える', () => {
  // Given: BASIC〜MASTERの2曲。achievedは全譜面AJ、unachievedはMASTERだけFC
  const songs = [createSong({ id: 'achieved' }), createSong({ id: 'unachieved' })]
  const records = [
    createRecord('achieved', 'BASIC', 'ALL JUSTICE'),
    createRecord('achieved', 'ADVANCED', 'ALL JUSTICE'),
    createRecord('achieved', 'EXPERT', 'ALL JUSTICE'),
    createRecord('achieved', 'MASTER', 'ALL JUSTICE'),
    createRecord('unachieved', 'BASIC', 'ALL JUSTICE'),
    createRecord('unachieved', 'ADVANCED', 'ALL JUSTICE'),
    createRecord('unachieved', 'EXPERT', 'ALL JUSTICE'),
    createRecord('unachieved', 'MASTER', 'FULL COMBO'),
  ]

  // When
  const result = calculateRainbowGoalProgress(createGoal({}), songs, records)

  // Then
  assert.equal(result.current, 1)
  assert.equal(result.target, 2)
  assert.equal(result.targetCount, 2)
  assert.equal(result.achieved, false)
})

test('固定件数は対象楽曲数が減っても維持する', () => {
  // Given
  const goal = createGoal({ count: 3 })

  // When
  const result = calculateRainbowGoalProgress(goal, [createSong()], [])

  // Then
  assert.equal(result.target, 3)
  assert.equal(result.achieved, false)
})

test('対象楽曲が0件の虹枠目標は未達成として扱う', () => {
  // Given
  const goal = createGoal({})

  // When
  const result = calculateRainbowGoalProgress(goal, [], [])

  // Then
  assert.equal(result.target, 0)
  assert.equal(result.targetCount, 0)
  assert.equal(result.achieved, false)
})

test('残数と割合は対象楽曲数から既存の件数目標と同様に算出する', () => {
  // Given
  const songs = [
    createSong({ id: 'song-1' }),
    createSong({ id: 'song-2' }),
    createSong({ id: 'song-3' }),
  ]

  // When
  const remainingResult = calculateRainbowGoalProgress(createGoal({ remaining: 1 }), songs, [])
  const percentResult = calculateRainbowGoalProgress(createGoal({ percent: 50 }), songs, [])

  // Then
  assert.equal(remainingResult.target, 2)
  assert.equal(remainingResult.targetCount, 3)
  assert.equal(percentResult.target, 2)
})

test('対象楽曲の必須譜面をすべてAJにした虹枠目標は達成として扱う', () => {
  // Given
  const songs = [createSong()]
  const records = [
    createRecord('song-1', 'BASIC', 'ALL JUSTICE'),
    createRecord('song-1', 'ADVANCED', 'ALL JUSTICE'),
    createRecord('song-1', 'EXPERT', 'ALL JUSTICE'),
    createRecord('song-1', 'MASTER', 'ALL JUSTICE'),
  ]

  // When
  const result = calculateRainbowGoalProgress(createGoal({}), songs, records)

  // Then
  assert.equal(result.current, 1)
  assert.equal(result.target, 1)
  assert.equal(result.achieved, true)
})

test('割合指定の目標曲数は端数の有無どおりに達成を判定すること', () => {
  // Given: 対象250曲のうち161曲で虹枠を達成している
  const songs = Array.from({ length: 250 }, (_, index) => createSong({ id: `song-${index}` }))
  const records = songs
    .slice(0, 161)
    .flatMap((song) =>
      getRainbowRequiredDifficulties(song).map((difficulty) =>
        createRecord(song.id, difficulty, 'ALL JUSTICE')
      )
    )

  // When
  const exact = calculateRainbowGoalProgress(createGoal({ percent: 64.4 }), songs, records)
  const above = calculateRainbowGoalProgress(createGoal({ percent: 64.41 }), songs, records)

  // Then
  assert.deepEqual([exact.target, exact.achieved], [161, true])
  assert.deepEqual([above.target, above.achieved], [162, false])
})
