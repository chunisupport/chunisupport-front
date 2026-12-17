import assert from 'node:assert/strict'
import test from 'node:test'
import type { GoalDTO, MasterDataDTO, VersionDTO } from '../../../types/api'
import { buildDefaultFilter } from '../../../utils/recordFilterDefaults'
import type { PlayerRecordWithSongMeta } from '../../../utils/recordMerger'
import { isRecordMatched } from '../../users/UserRecord/utils/filtering'
import { buildGoalRecordFilter, isGoalRecordNavigationEnabled } from './goalRecordFilter'

const MASTER_DATA: MasterDataDTO = {
  difficulties: [
    { id: 1, name: 'BASIC' },
    { id: 2, name: 'EXPERT' },
    { id: 3, name: 'MASTER' },
    { id: 4, name: 'ULTIMA' },
  ],
  genres: [
    { id: 10, name: 'POPS & ANIME', short_name: 'P&A' },
    { id: 11, name: 'niconico', short_name: 'nico' },
  ],
  versions: [],
  name_folders: [],
  account_types: [],
  rating_bands: [],
  achievement_types: [],
  possessions: [],
}

const VERSIONS: VersionDTO[] = [
  { id: 100, name: 'CHUNITHM LUMINOUS', short_name: 'LMN', released_at: '2023-12-14' },
  { id: 101, name: 'CHUNITHM VERSE', short_name: 'VRS', released_at: '2024-12-12' },
]

/**
 * フィルター変換テスト用の目標を作る。
 *
 * @param overrides - テストごとに差し替える目標項目。
 * @returns フィルター変換に使う目標。
 */
const createGoal = (overrides: Partial<GoalDTO> = {}): GoalDTO => ({
  id: 1,
  group_id: null,
  title: 'SSを目指す',
  achievement_type: 'score_count',
  achievement_params: { score: 1000000, count: 1 },
  attributes: {},
  invert_value: false,
  invert_percentage: false,
  gauge_start: 0,
  apply_gauge_start_to_percentage: false,
  sort_order: 1,
  created_at: '2026-01-01T00:00:00Z',
  ...overrides,
})

/**
 * 通常レコードフィルターとの一致テスト用レコードを作る。
 *
 * @param overrides - テストごとに差し替えるレコード項目。
 * @returns 楽曲メタ情報付きプレイヤーレコード。
 */
const createRecord = (
  overrides: Partial<PlayerRecordWithSongMeta> = {}
): PlayerRecordWithSongMeta => ({
  is_played: true,
  is_op_target: true,
  updated_at: null,
  difficulty: 'MASTER',
  id: 'song-1',
  title: 'Song',
  reading: 'ソング',
  artist: 'Artist',
  const: 14,
  is_const_unknown: false,
  score: 999999,
  rating: 15,
  overpower: 70,
  justice_count: null,
  overpower_percent: 80,
  img: '',
  clear_lamp: 'CLEAR',
  combo_lamp: null,
  full_chain: null,
  slot: null,
  genre: 'POPS & ANIME',
  name_folder_code: 'SA',
  release: '2024-12-12',
  release_version: 'VERSE',
  notes: 1000,
  ...overrides,
})

test('目標属性を難易度・定数・ジャンル・バージョンのフィルターへ変換する', () => {
  // Given
  const goal = createGoal({
    attributes: { diff: 2, const: { min: 12.5, max: 14.8 }, genre: 11, ver: 2 },
  })

  // When
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)

  // Then
  assert.deepEqual(filter.difficulties, ['EXPERT'])
  assert.deepEqual(filter.const, { min: 12.5, max: 14.8 })
  assert.deepEqual(filter.genres, ['niconico'])
  assert.deepEqual(filter.versions, ['VERSE'])
  assert.equal(filter.constFilterMode, 'number')
  assert.equal(filter.scoreFilterMode, 'number')
})

test('属性未指定時は全難易度・全定数・全ジャンル・全バージョンを対象にする', () => {
  // Given
  const goal = createGoal()

  // When
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)

  // Then: 通常のレコード画面の初期値と同じ全選択の形にし、絞り込みダイアログでも全選択として表示する。
  assert.deepEqual(filter.difficulties, ['BASIC', 'EXPERT', 'MASTER', 'ULTIMA'])
  assert.deepEqual(filter.const, { min: 1, max: 16 })
  assert.deepEqual(filter.genres, ['POPS & ANIME', 'niconico'])
  assert.equal(filter.versions, null)
  assert.equal(filter.nameFolders, null)
})

for (const { label, attributes } of [
  { label: '難易度だけ', attributes: { diff: [] } },
  { label: 'ジャンルだけ', attributes: { genre: [] } },
  { label: 'バージョンだけ', attributes: { ver: [] } },
]) {
  test(`${label}が空配列の場合はレコード遷移を無効にして代表レコードに一致しない`, () => {
    // Given: 空指定以外の条件には一致するレコードと、属性を1つだけ空にした目標。
    const record = createRecord()
    const defaultFilter = buildGoalRecordFilter(createGoal(), MASTER_DATA, VERSIONS)
    assert.equal(isRecordMatched(record, defaultFilter), true)
    const goal = createGoal({ attributes })

    // When
    const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)

    // Then: 空指定を未指定として扱わず、遷移も照合も無効にする。
    assert.equal(isGoalRecordNavigationEnabled(goal), false)
    assert.equal(isRecordMatched(record, filter), false)
  })
}

test('難易度・ジャンル・バージョンをすべて空にした場合は空のフィルターを返して遷移を無効にする', () => {
  // Given
  const goal = createGoal({
    attributes: { diff: [], genre: [], ver: [] },
  })

  // When
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)

  // Then
  assert.deepEqual(filter.difficulties, [])
  assert.deepEqual(filter.genres, [])
  assert.deepEqual(filter.versions, [])
  assert.equal(isGoalRecordNavigationEnabled(goal), false)
  assert.equal(isRecordMatched(createRecord(), filter), false)
})

for (const achievement_type of ['score_count', 'avg_score', 'rank_count'] as const) {
  test(`${achievement_type}の目標スコア0では未達成譜面がないため遷移を無効にする`, () => {
    // Given: 0点を達成条件とする目標。
    const goal = createGoal({ achievement_type, achievement_params: { score: 0, count: 1 } })

    // When: 未達成フィルターへ変換する。
    const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)

    // Then: プレイ済み0点も未プレイ0点も未達成として表示しない。
    assert.equal(isGoalRecordNavigationEnabled(goal), false)
    assert.equal(isRecordMatched(createRecord({ score: 0 }), filter), false)
    assert.equal(isRecordMatched(createRecord({ score: 0, is_played: false }), filter), false)
    assert.equal(isRecordMatched(createRecord({ score: 1 }), filter), false)
  })
}

test('目標スコア1では0点を未達成として含め、遷移も有効にする', () => {
  // Given: 最小の正の目標スコア。
  const goal = createGoal({ achievement_params: { score: 1, count: 1 } })

  // When: 未達成フィルターへ変換する。
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)

  // Then: 0点と1点の境界を正確に区別する。
  assert.equal(isGoalRecordNavigationEnabled(goal), true)
  assert.equal(isRecordMatched(createRecord({ score: 0 }), filter), true)
  assert.equal(isRecordMatched(createRecord({ score: 0, is_played: false }), filter), true)
  assert.equal(isRecordMatched(createRecord({ score: 1 }), filter), false)
})

test('スコア件数目標では目標スコア未満の譜面だけに一致する', () => {
  // Given
  const filter = buildGoalRecordFilter(createGoal(), MASTER_DATA, VERSIONS)

  // When & Then
  assert.equal(isRecordMatched(createRecord({ score: 999999 }), filter), true)
  assert.equal(isRecordMatched(createRecord({ score: 1000000 }), filter), false)
})

test('平均スコア目標では目標平均値未満の個別譜面だけに一致する', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'avg_score',
    achievement_params: { score: 1005000 },
  })
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)

  // When & Then
  assert.equal(isRecordMatched(createRecord({ score: 1004999 }), filter), true)
  assert.equal(isRecordMatched(createRecord({ score: 1005000 }), filter), false)
})

test('単曲レート目標17.45では17.44を未達成に含め17.45は含めない', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'rating_count',
    achievement_params: { rating: 17.45, count: 1 },
  })
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)

  // When & Then
  assert.equal(filter.rating.max, 17.44)
  assert.equal(
    isRecordMatched(createRecord({ const: 15.4, score: 1007900, rating: 17.44 }), filter),
    true
  )
  assert.equal(
    isRecordMatched(createRecord({ const: 15.4, score: 1007900, rating: 17.45 }), filter),
    false
  )
})

test('単曲レート目標では理論上到達可能かつ目標未満の譜面だけに一致する', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'rating_count',
    achievement_params: { rating: 18, count: 1 },
  })
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)

  // When & Then
  assert.equal(isGoalRecordNavigationEnabled(goal), true)
  assert.equal(isRecordMatched(createRecord({ const: 15.8, rating: 17.9 }), filter), false)
  assert.equal(isRecordMatched(createRecord({ const: 15.9, rating: 17.99 }), filter), true)
  assert.equal(isRecordMatched(createRecord({ const: 15.9, rating: 18 }), filter), false)
})

test('ハードランプ目標では要求ランプ未満の譜面だけに一致する', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'hardlamp_count',
    achievement_params: { lamp: 'ABS', count: 1 },
  })
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)

  // When & Then
  assert.equal(isRecordMatched(createRecord({ clear_lamp: 'BRAVE' }), filter), true)
  assert.equal(isRecordMatched(createRecord({ clear_lamp: 'ABSOLUTE' }), filter), false)
})

test('コンボランプ目標では要求ランプ未満の譜面だけに一致する', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'combolamp_count',
    achievement_params: { lamp: 'AJ', count: 1 },
  })
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)

  // When & Then
  assert.equal(isRecordMatched(createRecord({ combo_lamp: 'FULL COMBO' }), filter), true)
  assert.equal(isRecordMatched(createRecord({ combo_lamp: 'ALL JUSTICE' }), filter), false)
})

test('FULL CHAIN PLATINUM目標ではPLATINUM未満の譜面だけに一致する', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'fullchain_count',
    achievement_params: { lamp: 'PLATINUM', count: 1 },
  })
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)

  // When & Then
  assert.equal(isGoalRecordNavigationEnabled(goal), true)
  assert.equal(isRecordMatched(createRecord({ full_chain: 'FULL CHAIN GOLD' }), filter), true)
  assert.equal(isRecordMatched(createRecord({ full_chain: 'FULL CHAIN PLATINUM' }), filter), false)
  assert.equal(isRecordMatched(createRecord({ full_chain: 'FULL CHAIN RAINBOW' }), filter), false)
  assert.equal(isRecordMatched(createRecord({ full_chain: null }), filter), true)
})

test('不正なFULL CHAIN値ではレコード遷移を無効にする', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'fullchain_count',
    achievement_params: { lamp: 'SILVER', count: 1 } as GoalDTO['achievement_params'],
  })

  // When
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)
  const defaultFilter = buildDefaultFilter(MASTER_DATA.genres, VERSIONS)

  // Then
  assert.equal(isGoalRecordNavigationEnabled(goal), false)
  assert.deepEqual(filter.chain_lamp, defaultFilter.chain_lamp)
})

test('不正なハードランプ値ではレコード遷移を無効にし、フィルター変換で例外を投げない', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'hardlamp_count',
    achievement_params: { lamp: 'OLD', count: 1 } as GoalDTO['achievement_params'],
  })

  // When
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)
  const defaultFilter = buildDefaultFilter(MASTER_DATA.genres, VERSIONS)

  // Then
  assert.equal(isGoalRecordNavigationEnabled(goal), false)
  assert.deepEqual(filter.hard_lamp, defaultFilter.hard_lamp)
})

test('不正なコンボランプ値ではレコード遷移を無効にし、フィルター変換で例外を投げない', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'combolamp_count',
    achievement_params: { lamp: 'OLD', count: 1 } as GoalDTO['achievement_params'],
  })

  // When
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)
  const defaultFilter = buildDefaultFilter(MASTER_DATA.genres, VERSIONS)

  // Then
  assert.equal(isGoalRecordNavigationEnabled(goal), false)
  assert.deepEqual(filter.combo_lamp, defaultFilter.combo_lamp)
})

test('ランプ目標の成果パラメータ形式が不正でもフィルター変換で例外を投げない', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'hardlamp_count',
    achievement_params: null as unknown as GoalDTO['achievement_params'],
  })

  // When
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)
  const defaultFilter = buildDefaultFilter(MASTER_DATA.genres, VERSIONS)

  // Then
  assert.equal(isGoalRecordNavigationEnabled(goal), false)
  assert.deepEqual(filter.hard_lamp, defaultFilter.hard_lamp)
})

test('未プレイ譜面を未達成としてフィルターに含める', () => {
  // Given
  const filter = buildGoalRecordFilter(createGoal(), MASTER_DATA, VERSIONS)

  // When
  const matched = isRecordMatched(
    createRecord({ is_played: false, score: 0, clear_lamp: null, combo_lamp: null }),
    filter
  )

  // Then
  assert.equal(filter.excludeNoPlay, false)
  assert.equal(matched, true)
})

test('虹枠目標ではAJ以外の通常譜面を未達成として表示する', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'rainbow_count',
    achievement_params: {},
    attributes: { genre: 10, ver: 2 },
  })

  // When
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)

  // Then
  assert.equal(isGoalRecordNavigationEnabled(goal), true)
  assert.equal(isRecordMatched(createRecord({ combo_lamp: null }), filter), true)
  assert.equal(isRecordMatched(createRecord({ combo_lamp: 'FULL COMBO' }), filter), true)
  assert.equal(isRecordMatched(createRecord({ combo_lamp: 'ALL JUSTICE' }), filter), false)
})

test('集計系目標ではレコード遷移を無効にする', () => {
  // Given
  const goals = ['total_score', 'overpower_value', 'overpower_percent'].map((achievementType) =>
    createGoal({ achievement_type: achievementType as GoalDTO['achievement_type'] })
  )

  // When & Then
  goals.forEach((goal) => {
    assert.equal(isGoalRecordNavigationEnabled(goal), false)
  })
  assert.equal(isGoalRecordNavigationEnabled(createGoal()), true)
})

test('楽曲名順を指定した目標は楽曲名順フィルター付きでレコード遷移できる', () => {
  // Given
  const goal = createGoal({ attributes: { name_folder: ['A', 'SA'] } })

  // When
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)

  // Then
  assert.equal(isGoalRecordNavigationEnabled(goal), true)
  assert.deepEqual(filter.nameFolders, ['A', 'SA'])
  assert.equal(isRecordMatched(createRecord({ name_folder_code: 'SA' }), filter), true)
  assert.equal(isRecordMatched(createRecord({ name_folder_code: 'KA' }), filter), false)
})

test('楽曲名順が単一コードの目標は1件の楽曲名順フィルターへ変換する', () => {
  // Given
  const goal = createGoal({ attributes: { name_folder: 'KA' } })

  // When
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)

  // Then
  assert.deepEqual(filter.nameFolders, ['KA'])
})

test('楽曲名順が空配列の目標ではレコード遷移を無効にする', () => {
  // Given
  const goal = createGoal({ attributes: { name_folder: [] } })

  // When
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)

  // Then
  assert.equal(isGoalRecordNavigationEnabled(goal), false)
  assert.deepEqual(filter.difficulties, [])
  assert.deepEqual(filter.nameFolders, [])
})

test('有効なハードランプ値の目標はレコード遷移できる', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'hardlamp_count',
    achievement_params: { lamp: 'ABS', count: 1 },
  })

  // When
  const enabled = isGoalRecordNavigationEnabled(goal)

  // Then
  assert.equal(enabled, true)
})

test('有効なコンボランプ値の目標はレコード遷移できる', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'combolamp_count',
    achievement_params: { lamp: 'AJ', count: 1 },
  })

  // When
  const enabled = isGoalRecordNavigationEnabled(goal)

  // Then
  assert.equal(enabled, true)
})

test('OP対象目標ではOP理論値対象を固定した通常レコードフィルターへ遷移できる', () => {
  // Given
  const goal = createGoal({
    attributes: { chart_target: 'OP_TARGET' },
  })

  // When
  const filter = buildGoalRecordFilter(goal, MASTER_DATA, VERSIONS)

  // Then
  assert.equal(isGoalRecordNavigationEnabled(goal), true)
  assert.equal(filter.opTargetOnly, true)
  assert.equal(filter.opTargetType, 'theoretical')
  assert.equal(
    isRecordMatched(
      createRecord({ id: 'song-1', difficulty: 'MASTER', is_op_target: false }),
      filter,
      new Map([['song-1', 'MASTER']])
    ),
    true
  )
  assert.equal(
    isRecordMatched(
      createRecord({ id: 'song-1', difficulty: 'ULTIMA', is_op_target: true }),
      filter,
      new Map([['song-1', 'MASTER']])
    ),
    false
  )
})
