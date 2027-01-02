import assert from 'node:assert/strict'
import test from 'node:test'
import type { GoalDTO, PlayerRecordDTO, SongDTO } from '../../../types/api'
import { calculateGoalProgress, filterRecordsByAttributes } from './goalProgress'

/**
 * 目標進捗テスト用のプレイヤーレコードを作る。
 *
 * @param overrides - テストごとに差し替えるレコード項目。
 * @returns 目標進捗計算に使うプレイヤーレコード。
 */
const createRecord = (overrides: Partial<PlayerRecordDTO>): PlayerRecordDTO => ({
  is_played: true,
  is_op_target: true,
  updated_at: null,
  difficulty: 'MASTER',
  id: 'song-1',
  title: 'Song',
  artist: 'Artist',
  const: 14,
  is_const_unknown: false,
  score: 1000000,
  rating: 16,
  overpower: 5,
  justice_count: null,
  overpower_percent: 41.67,
  img: '',
  clear_lamp: 'CLEAR',
  combo_lamp: null,
  full_chain: null,
  slot: null,
  ...overrides,
})

/**
 * 目標進捗テスト用の楽曲を作る。
 *
 * @param overrides - テストごとに差し替える楽曲項目。
 * @returns 目標進捗計算に使う楽曲。
 */
const createSong = (overrides: Partial<SongDTO>): SongDTO => ({
  id: 'song-1',
  title: 'Song',
  reading: null,
  name_folder_code: 'NUMBER',
  artist: 'Artist',
  genre: 'POPS',
  bpm: null,
  release: null,
  jacket: null,
  maxop: 10,
  is_maxop_unknown: false,
  op_target_difficulty: null,
  is_new: false,
  unlock_required: false,
  charts: {},
  ...overrides,
})

/**
 * 目標進捗テスト用のGoal DTOを作る。
 *
 * @param overrides - テストごとに差し替える目標項目。
 * @returns 目標進捗計算に使うGoal DTO。
 */
const createGoal = (overrides: Partial<GoalDTO>): GoalDTO => ({
  id: 1,
  group_id: null,
  title: 'goal',
  achievement_type: 'score_count',
  achievement_params: { score: 1000000 },
  attributes: {},
  invert_value: false,
  invert_percentage: false,
  gauge_start: 0,
  apply_gauge_start_to_percentage: false,
  sort_order: 1,
  created_at: '2026-01-01T00:00:00Z',
  ...overrides,
})

test('ハードランプは未達・一致・上位を区別し、上位も達成件数に含める', () => {
  // Given: BRAVE目標に対しランプなし・下位・一致・上位の4譜面。
  const goal = createGoal({
    achievement_type: 'hardlamp_count',
    achievement_params: { lamp: 'BRV', count: 4 },
  })
  const records = [null, 'HARD', 'BRAVE', 'ABSOLUTE'] as const

  // When & Then: 1件ずつ判定し、下位を含めないことも確認する。
  for (const [index, clear_lamp] of records.entries()) {
    const result = calculateGoalProgress(goal, [createRecord({ clear_lamp })], [])
    assert.equal(result.current, index >= 2 ? 1 : 0, String(clear_lamp))
  }
})

test('コンボランプは未達・一致・上位を区別し、AJCもAJ達成件数に含める', () => {
  // Given: FC目標とAJ目標に対する全コンボランプ。
  const records = [
    createRecord({ combo_lamp: null }),
    createRecord({ combo_lamp: 'FULL COMBO' }),
    createRecord({ combo_lamp: 'ALL JUSTICE' }),
    createRecord({ combo_lamp: 'ALL JUSTICE', score: 1010000 }),
  ]
  for (const [lamp, minimumIndex] of [
    ['FC', 1],
    ['AJ', 2],
  ] as const) {
    const goal = createGoal({
      achievement_type: 'combolamp_count',
      achievement_params: { lamp, count: 4 },
    })

    // When & Then: 一致と上位だけが達成になる。
    for (const [index, record] of records.entries()) {
      const result = calculateGoalProgress(goal, [record], [])
      assert.equal(
        result.current,
        index >= minimumIndex ? 1 : 0,
        `${lamp}:${record.combo_lamp}:${record.score}`
      )
    }
  }
})

test('件数目標のcountが欠落している場合は現在の対象譜面数を目標値にする', () => {
  const records = [
    createRecord({ id: 'song-1', score: 1000000 }),
    createRecord({ id: 'song-2', score: 990000 }),
    createRecord({ id: 'song-3', score: 1000000 }),
  ]
  const goal = createGoal({
    achievement_params: { score: 1000000 },
  })

  const progress = calculateGoalProgress(goal, records, [])

  assert.equal(progress.current, 2)
  assert.equal(progress.target, 3)
  assert.equal(progress.targetCount, 3)
  assert.equal(progress.percent, (2 / 3) * 100)
  assert.equal(progress.achieved, false)
})

test('件数目標のcountが指定されている場合は固定目標値を維持する', () => {
  const records = [
    createRecord({ id: 'song-1', score: 1000000 }),
    createRecord({ id: 'song-2', score: 1000000 }),
    createRecord({ id: 'song-3', score: 990000 }),
  ]
  const goal = createGoal({
    achievement_params: { score: 1000000, count: 2 },
  })

  const progress = calculateGoalProgress(goal, records, [])

  assert.equal(progress.current, 2)
  assert.equal(progress.target, 2)
  assert.equal(progress.targetCount, 3)
  assert.equal(progress.achieved, true)
})

test('件数目標のremainingを最大件数から差し引いて目標値にする', () => {
  // Given
  const records = [
    createRecord({ id: 'song-1', score: 1000000 }),
    createRecord({ id: 'song-2', score: 1000000 }),
    createRecord({ id: 'song-3', score: 990000 }),
  ]
  const goal = createGoal({
    achievement_params: { score: 1000000, remaining: 1 },
  })

  // When
  const progress = calculateGoalProgress(goal, records, [])

  // Then
  assert.equal(progress.target, 2)
  assert.equal(progress.achieved, true)
})

test('件数目標のpercentを最大件数に掛けて目標値にする', () => {
  // Given
  const records = [
    createRecord({ id: 'song-1', score: 1000000 }),
    createRecord({ id: 'song-2', score: 990000 }),
    createRecord({ id: 'song-3', score: 990000 }),
    createRecord({ id: 'song-4', score: 1000000 }),
  ]
  const goal = createGoal({
    achievement_params: { score: 1000000, percent: 50 },
  })

  // When
  const progress = calculateGoalProgress(goal, records, [])

  // Then
  assert.equal(progress.target, 2)
  assert.equal(progress.achieved, true)
})

test('平均スコア目標は必要点数を譜面合計から端数切り上げで算出する', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'avg_score',
    achievement_params: { score: 1000000.25 },
  })
  const records = [
    createRecord({ id: 'one', score: 1000000 }),
    createRecord({ id: 'two', score: 1000000 }),
  ]

  // When
  const progress = calculateGoalProgress(goal, records, [])

  // Then
  assert.equal(progress.current, 1000000)
  assert.equal(progress.targetCount, 2)
  assert.equal(progress.remainingScore, 1)
  assert.equal(progress.achieved, false)
})

test('平均表示の切り捨て値から逆算せずスコア合計から必要点数を求める', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'avg_score',
    achievement_params: { score: 1000000 },
  })
  const records = [
    createRecord({ id: 'one', score: 1000000 }),
    createRecord({ id: 'two', score: 999999 }),
  ]

  // When
  const progress = calculateGoalProgress(goal, records, [])

  // Then
  assert.equal(progress.current, 999999)
  assert.equal(progress.remainingScore, 1)
  assert.equal(progress.achieved, false)
})

test('平均スコア目標を達成した場合の必要点数は0点', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'avg_score',
    achievement_params: { score: 1000000 },
  })
  const records = [
    createRecord({ id: 'one', score: 1010000 }),
    createRecord({ id: 'two', score: 1000000 }),
  ]

  // When
  const progress = calculateGoalProgress(goal, records, [])

  // Then
  assert.equal(progress.current, 1005000)
  assert.equal(progress.remainingScore, 0)
  assert.equal(progress.achieved, true)
})

test('単曲レート達成数は到達可能譜面だけを動的分母にして現在値を数える', () => {
  // Given: 18.00へ届かない定数15.8と、届く定数15.9以上の譜面。
  const records = [
    createRecord({ id: 'unreachable', const: 15.8, rating: 17.95 }),
    createRecord({ id: 'achieved', const: 15.9, rating: 18 }),
    createRecord({ id: 'unachieved', const: 16, rating: 17.99 }),
  ]
  const goal = createGoal({
    achievement_type: 'rating_count',
    achievement_params: { rating: 18 },
  })

  // When
  const progress = calculateGoalProgress(goal, records, [])

  // Then: 到達可能な2譜面が分母となり、そのうち1譜面が達成済み。
  assert.deepEqual(progress, {
    current: 1,
    target: 2,
    percent: 50,
    achieved: false,
    targetCount: 2,
    hasUnknownMaxOp: false,
  })
})

test('単曲レート達成数の残数と割合は到達可能譜面数から目標件数へ変換する', () => {
  // Given
  const records = [
    createRecord({ id: 'one', const: 15.9, rating: 18 }),
    createRecord({ id: 'two', const: 16, rating: 18 }),
    createRecord({ id: 'three', const: 16, rating: 17.9 }),
    createRecord({ id: 'unreachable', const: 15.8, rating: 17.9 }),
  ]
  const remainingGoal = createGoal({
    achievement_type: 'rating_count',
    achievement_params: { rating: 18, remaining: 1 },
  })
  const percentGoal = createGoal({
    achievement_type: 'rating_count',
    achievement_params: { rating: 18, percent: 50 },
  })

  // When
  const remainingProgress = calculateGoalProgress(remainingGoal, records, [])
  const percentProgress = calculateGoalProgress(percentGoal, records, [])

  // Then
  assert.equal(remainingProgress.target, 2)
  assert.equal(remainingProgress.achieved, true)
  assert.equal(percentProgress.target, 2)
  assert.equal(percentProgress.achieved, true)
})

test('目標値が0かつ対象件数が0の各種目標を達成扱いにしない', () => {
  // Given
  const goals = [
    createGoal({ achievement_type: 'rank_count', achievement_params: { score: 1000000 } }),
    createGoal({ achievement_type: 'score_count', achievement_params: { score: 1000000 } }),
    createGoal({ achievement_type: 'rating_count', achievement_params: { rating: 18 } }),
    createGoal({ achievement_type: 'hardlamp_count', achievement_params: { lamp: 'HRD' } }),
    createGoal({ achievement_type: 'combolamp_count', achievement_params: { lamp: 'FC' } }),
    createGoal({ achievement_type: 'fullchain_count', achievement_params: { lamp: 'GOLD' } }),
    createGoal({ achievement_type: 'total_score', achievement_params: {} }),
    createGoal({ achievement_type: 'overpower_value', achievement_params: {} }),
    createGoal({ achievement_type: 'overpower_percent', achievement_params: { total: 0 } }),
  ]

  // When / Then
  for (const goal of goals) {
    const progress = calculateGoalProgress(goal, [], [])
    assert.equal(progress.target, 0, goal.achievement_type)
    assert.equal(progress.targetCount, 0, goal.achievement_type)
    assert.equal(progress.achieved, false, goal.achievement_type)
  }

  const averageProgress = calculateGoalProgress(
    createGoal({ achievement_type: 'avg_score', achievement_params: { score: 1000000 } }),
    [],
    []
  )
  assert.equal(averageProgress.targetCount, 0)
  assert.equal(averageProgress.achieved, false)
})

test('単曲レートへ到達可能な譜面がなくなった場合は未達成として扱う', () => {
  // Given: 保存後の定数変更で18.00へ到達できる譜面が0件になった状態。
  const goal = createGoal({
    achievement_type: 'rating_count',
    achievement_params: { rating: 18 },
  })

  // When
  const progress = calculateGoalProgress(goal, [createRecord({ const: 15.8, rating: 17.95 })], [])

  // Then
  assert.equal(progress.current, 0)
  assert.equal(progress.target, 0)
  assert.equal(progress.targetCount, 0)
  assert.equal(progress.percent, 0)
  assert.equal(progress.achieved, false)
})

test('必要件数が0の目標は、対象があれば達成率100%、対象がなければ0%になること', () => {
  // Given: 割合0%と、対象の全件を残数に指定した目標
  const records = [createRecord({ score: 900_000 })]
  const goals = [
    createGoal({ achievement_params: { score: 1_000_000, percent: 0 } }),
    createGoal({ achievement_params: { score: 1_000_000, remaining: 1 } }),
  ]

  for (const goal of goals) {
    // When
    const withTarget = calculateGoalProgress(goal, records, [])
    const withoutTarget = calculateGoalProgress(goal, [], [])

    // Then
    assert.deepEqual([withTarget.target, withTarget.percent, withTarget.achieved], [0, 100, true])
    assert.deepEqual(
      [withoutTarget.target, withoutTarget.percent, withoutTarget.achieved],
      [0, 0, false]
    )
  }
})

test('不正なハードランプ目標値では達成件数を0として扱う', () => {
  // Given
  const records = [
    createRecord({ id: 'song-1', clear_lamp: 'CATASTROPHY' }),
    createRecord({ id: 'song-2', clear_lamp: 'ABSOLUTE' }),
  ]
  const goal = createGoal({
    achievement_type: 'hardlamp_count',
    achievement_params: { lamp: 'OLD', count: 1 } as GoalDTO['achievement_params'],
  })

  // When
  const progress = calculateGoalProgress(goal, records, [])

  // Then
  assert.equal(progress.current, 0)
  assert.equal(progress.target, 1)
  assert.equal(progress.achieved, false)
})

test('不正なコンボランプ目標値では達成件数を0として扱う', () => {
  // Given
  const records = [
    createRecord({ id: 'song-1', combo_lamp: 'ALL JUSTICE' }),
    createRecord({ id: 'song-2', combo_lamp: 'FULL COMBO' }),
  ]
  const goal = createGoal({
    achievement_type: 'combolamp_count',
    achievement_params: { lamp: 'OLD', count: 1 } as GoalDTO['achievement_params'],
  })

  // When
  const progress = calculateGoalProgress(goal, records, [])

  // Then
  assert.equal(progress.current, 0)
  assert.equal(progress.target, 1)
  assert.equal(progress.achieved, false)
})

for (const [lamp, expected] of [
  ['GOLD', 3],
  ['PLATINUM', 2],
  ['RAINBOW', 1],
] as const) {
  test(`FULL CHAIN ${lamp}目標は指定ランプ以上の譜面を数える`, () => {
    // Given: GOLD・PLATINUM・RAINBOW・FULL CHAINなしが1件ずつ。
    const records = [
      createRecord({ id: 'song-1', full_chain: 'FULL CHAIN GOLD' }),
      createRecord({ id: 'song-2', full_chain: 'FULL CHAIN PLATINUM' }),
      createRecord({ id: 'song-3', full_chain: 'FULL CHAIN RAINBOW' }),
      createRecord({ id: 'song-4', full_chain: null }),
    ]
    const goal = createGoal({
      achievement_type: 'fullchain_count',
      achievement_params: { lamp, count: 1 },
    })

    // When
    const progress = calculateGoalProgress(goal, records, [])

    // Then: 指定ランプより上のランプも達成として数える。
    assert.equal(progress.current, expected)
    assert.equal(progress.targetCount, 4)
    assert.equal(progress.achieved, true)
  })
}

test('不正なFULL CHAIN目標値では達成件数を0として扱う', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'fullchain_count',
    achievement_params: { lamp: 'SILVER', count: 1 } as GoalDTO['achievement_params'],
  })

  // When
  const progress = calculateGoalProgress(
    goal,
    [createRecord({ full_chain: 'FULL CHAIN GOLD' })],
    []
  )

  // Then
  assert.equal(progress.current, 0)
  assert.equal(progress.target, 1)
  assert.equal(progress.achieved, false)
})

test('ランプ目標の成果パラメータ形式が不正でも未達成として扱う', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'hardlamp_count',
    achievement_params: null as unknown as GoalDTO['achievement_params'],
  })

  // When
  const progress = calculateGoalProgress(goal, [], [])

  // Then
  assert.equal(progress.current, 0)
  assert.equal(progress.target, 1)
  assert.equal(progress.achieved, false)
})

test('総スコア目標のtotalが欠落している場合は対象譜面数から理論値を計算する', () => {
  const records = [
    createRecord({ id: 'song-1', score: 1010000 }),
    createRecord({ id: 'song-2', score: 1000000 }),
  ]
  const goal = createGoal({
    achievement_type: 'total_score',
    achievement_params: {},
  })

  const progress = calculateGoalProgress(goal, records, [])

  assert.equal(progress.current, 2010000)
  assert.equal(progress.target, 2020000)
  assert.equal(progress.targetCount, 2)
})

test('総スコア目標のremainingを理論値から差し引いて目標値にする', () => {
  // Given
  const records = [
    createRecord({ id: 'song-1', score: 1010000 }),
    createRecord({ id: 'song-2', score: 1000000 }),
  ]
  const goal = createGoal({
    achievement_type: 'total_score',
    achievement_params: { remaining: 10000 },
  })

  // When
  const progress = calculateGoalProgress(goal, records, [])

  // Then
  assert.equal(progress.target, 2010000)
  assert.equal(progress.achieved, true)
})

test('OVER POWER合計目標のtotalが欠落している場合は対象譜面の理論値合計を使う', () => {
  const records = [
    createRecord({ id: 'song-1', overpower: 9 }),
    createRecord({ id: 'song-2', overpower: 7 }),
  ]
  const songs = [
    createSong({
      id: 'song-1',
      maxop: 85,
      op_target_difficulty: 'MASTER',
      charts: { MASTER: { const: 14, is_const_unknown: false, notes: null } },
    }),
    createSong({
      id: 'song-2',
      maxop: 80,
      op_target_difficulty: 'MASTER',
      charts: { MASTER: { const: 13, is_const_unknown: false, notes: null } },
    }),
  ]
  const goal = createGoal({
    achievement_type: 'overpower_value',
    achievement_params: {},
  })

  const progress = calculateGoalProgress(goal, records, songs)

  assert.equal(progress.current, 16)
  assert.equal(progress.target, 165)
  assert.equal(progress.targetCount, 2)
})

test('OP対象条件では曲ごとのOP対象難易度に一致するレコードだけを抽出する', () => {
  // Given
  const records = [
    createRecord({ id: 'song-1', difficulty: 'MASTER', overpower: 8 }),
    createRecord({ id: 'song-1', difficulty: 'ULTIMA', overpower: 9 }),
    createRecord({ id: 'song-2', difficulty: 'MASTER', overpower: 7 }),
    createRecord({ id: 'song-2', difficulty: 'ULTIMA', overpower: 6 }),
  ]
  const songs = [
    createSong({
      id: 'song-1',
      op_target_difficulty: 'ULTIMA',
      charts: { ULTIMA: { const: 15, is_const_unknown: false, notes: null } },
    }),
    createSong({
      id: 'song-2',
      op_target_difficulty: 'MASTER',
      charts: { MASTER: { const: 14, is_const_unknown: false, notes: null } },
    }),
  ]

  // When
  const filtered = filterRecordsByAttributes(
    records,
    { chart_target: 'OP_TARGET' },
    {
      genres: [],
      difficulties: [],
      versions: [],
      name_folders: [],
      account_types: [],
      rating_bands: [],
      achievement_types: [],
      possessions: [],
    },
    songs,
    []
  )

  // Then
  assert.deepEqual(
    filtered.map((record) => `${record.id}:${record.difficulty}`),
    ['song-1:ULTIMA', 'song-2:MASTER']
  )
})

test('楽曲名順条件では通常・OP対象のどちらも対象フォルダの楽曲だけを抽出する', () => {
  // Given
  const records = [
    createRecord({ id: 'song-a', difficulty: 'MASTER' }),
    createRecord({ id: 'song-ka', difficulty: 'MASTER' }),
  ]
  const songs = [
    createSong({
      id: 'song-a',
      name_folder_code: 'A',
      op_target_difficulty: 'MASTER',
      charts: { MASTER: { const: 14, is_const_unknown: false, notes: null } },
    }),
    createSong({
      id: 'song-ka',
      name_folder_code: 'KA',
      op_target_difficulty: 'MASTER',
      charts: { MASTER: { const: 14, is_const_unknown: false, notes: null } },
    }),
  ]
  const masterData = {
    genres: [],
    difficulties: [],
    versions: [],
    name_folders: [],
    account_types: [],
    rating_bands: [],
    achievement_types: [],
    possessions: [],
  }

  // When
  const normal = filterRecordsByAttributes(records, { name_folder: 'KA' }, masterData, songs, [])
  const opTarget = filterRecordsByAttributes(
    records,
    { chart_target: 'OP_TARGET', name_folder: ['A'] },
    masterData,
    songs,
    []
  )
  const empty = filterRecordsByAttributes(records, { name_folder: [] }, masterData, songs, [])

  // Then
  assert.deepEqual(
    normal.map((record) => record.id),
    ['song-ka']
  )
  assert.deepEqual(
    opTarget.map((record) => record.id),
    ['song-a']
  )
  assert.deepEqual(empty, [])
})

test('属性が空配列の場合は対象レコードなしとして扱う', () => {
  // Given
  const records = [
    createRecord({ id: 'song-1', difficulty: 'MASTER' }),
    createRecord({ id: 'song-2', difficulty: 'ULTIMA' }),
  ]

  // When
  const filtered = filterRecordsByAttributes(
    records,
    { diff: [] },
    {
      genres: [],
      difficulties: [
        { id: 1, name: 'MASTER' },
        { id: 2, name: 'ULTIMA' },
      ],
      versions: [],
      name_folders: [],
      account_types: [],
      rating_bands: [],
      achievement_types: [],
      possessions: [],
    },
    [],
    []
  )

  // Then
  assert.deepEqual(filtered, [])
})

test('OP対象条件でも難易度属性が空配列の場合は対象レコードなしとして扱う', () => {
  // Given
  const records = [
    createRecord({ id: 'song-1', difficulty: 'MASTER' }),
    createRecord({ id: 'song-1', difficulty: 'ULTIMA' }),
  ]
  const songs = [
    createSong({
      id: 'song-1',
      op_target_difficulty: 'ULTIMA',
      charts: { ULTIMA: { const: 15, is_const_unknown: false, notes: null } },
    }),
  ]

  // When
  const filtered = filterRecordsByAttributes(
    records,
    { chart_target: 'OP_TARGET', diff: [] },
    {
      genres: [],
      difficulties: [
        { id: 1, name: 'MASTER' },
        { id: 2, name: 'ULTIMA' },
      ],
      versions: [],
      name_folders: [],
      account_types: [],
      rating_bands: [],
      achievement_types: [],
      possessions: [],
    },
    songs,
    []
  )

  // Then
  assert.deepEqual(filtered, [])
})

test('OP対象のOVER POWER合計は曲ごとの現在OP対象レコードOPを現在値にする', () => {
  // Given
  const records = [
    createRecord({ id: 'song-1', difficulty: 'MASTER', overpower: 80 }),
    createRecord({ id: 'song-1', difficulty: 'ULTIMA', overpower: 90, is_op_target: false }),
    createRecord({ id: 'song-2', difficulty: 'MASTER', overpower: 60, is_op_target: false }),
    createRecord({ id: 'song-2', difficulty: 'ULTIMA', overpower: 65 }),
  ]
  const songs = [
    createSong({
      id: 'song-1',
      maxop: 90,
      op_target_difficulty: 'ULTIMA',
      charts: {
        MASTER: { const: 14, is_const_unknown: false, notes: null },
        ULTIMA: { const: 15, is_const_unknown: false, notes: null },
      },
    }),
    createSong({
      id: 'song-2',
      maxop: 85,
      op_target_difficulty: 'MASTER',
      charts: {
        MASTER: { const: 14, is_const_unknown: false, notes: null },
        ULTIMA: { const: 14.5, is_const_unknown: false, notes: null },
      },
    }),
  ]
  const goal = createGoal({
    achievement_type: 'overpower_value',
    achievement_params: {},
    attributes: { chart_target: 'OP_TARGET' },
  })

  // When
  const progress = calculateGoalProgress(goal, records, songs)

  // Then
  assert.equal(progress.current, 145)
  assert.equal(progress.target, 175)
  assert.equal(progress.targetCount, 2)
})

test('OP対象フラグが全てfalseの場合は曲内最大OPで目標進捗を計算する', () => {
  // Given
  const records = [
    createRecord({ id: 'song-1', difficulty: 'MASTER', overpower: 80, is_op_target: false }),
    createRecord({ id: 'song-1', difficulty: 'ULTIMA', overpower: 90, is_op_target: false }),
  ]
  const songs = [
    createSong({
      id: 'song-1',
      maxop: 95,
      op_target_difficulty: 'ULTIMA',
      charts: {
        MASTER: { const: 14, is_const_unknown: false, notes: null },
        ULTIMA: { const: 16, is_const_unknown: false, notes: null },
      },
    }),
  ]
  const goal = createGoal({
    achievement_type: 'overpower_value',
    achievement_params: {},
    attributes: { chart_target: 'OP_TARGET' },
  })

  // When
  const progress = calculateGoalProgress(goal, records, songs)

  // Then
  assert.equal(progress.current, 90)
  assert.equal(progress.target, 95)
  assert.equal(progress.targetCount, 1)
})

test('未解禁曲設定はOVER POWER達成率の分母から差し引く', () => {
  // Given
  const records = [
    createRecord({
      id: 'song-1',
      difficulty: 'MASTER',
      overpower: 80,
      const: 14,
      is_op_target: true,
    }),
    createRecord({
      id: 'song-1',
      difficulty: 'ULTIMA',
      overpower: 0,
      const: 16,
      is_op_target: false,
    }),
  ]
  const songs = [
    createSong({
      id: 'song-1',
      maxop: 95,
      op_target_difficulty: 'ULTIMA',
      charts: {
        MASTER: { const: 14, is_const_unknown: false, notes: null },
        ULTIMA: { const: 16, is_const_unknown: false, notes: null },
      },
    }),
  ]
  const goal = createGoal({
    achievement_type: 'overpower_percent',
    achievement_params: { total: 100 },
    attributes: { chart_target: 'OP_TARGET' },
  })

  // When
  const progress = calculateGoalProgress(goal, records, songs, {
    records,
    versions: [],
    masterData: {
      genres: [],
      difficulties: [],
      versions: [],
      name_folders: [],
      account_types: [],
      rating_bands: [],
      achievement_types: [],
      possessions: [],
    },
    lockedSongs: [{ id: 'song-1', is_ultima: true }],
  })

  // Then
  assert.equal(progress.current, (80 / 85) * 100)
  assert.equal(progress.target, 100)
  assert.equal(progress.targetCount, 1)
})

test('OP対象の譜面定数が下限と等しい場合は除外しない', () => {
  // Given
  const records = [createRecord({ id: 'song-1', difficulty: 'MASTER' })]
  const songs = [
    createSong({
      id: 'song-1',
      op_target_difficulty: 'MASTER',
      charts: { MASTER: { const: 14, is_const_unknown: false, notes: null } },
    }),
  ]
  const masterData = {
    genres: [],
    difficulties: [],
    versions: [],
    name_folders: [],
    account_types: [],
    rating_bands: [],
    achievement_types: [],
    possessions: [],
  }

  // When
  const filtered = filterRecordsByAttributes(
    records,
    { chart_target: 'OP_TARGET', const: { min: 14 } },
    masterData,
    songs,
    []
  )

  // Then
  assert.deepEqual(
    filtered.map((record) => record.id),
    ['song-1']
  )
})

test('OP対象の譜面定数が上限と等しい場合は除外しない', () => {
  // Given
  const records = [createRecord({ id: 'song-1', difficulty: 'MASTER' })]
  const songs = [
    createSong({
      id: 'song-1',
      op_target_difficulty: 'MASTER',
      charts: { MASTER: { const: 14, is_const_unknown: false, notes: null } },
    }),
  ]
  const masterData = {
    genres: [],
    difficulties: [],
    versions: [],
    name_folders: [],
    account_types: [],
    rating_bands: [],
    achievement_types: [],
    possessions: [],
  }

  // When
  const filtered = filterRecordsByAttributes(
    records,
    { chart_target: 'OP_TARGET', const: { max: 14 } },
    masterData,
    songs,
    []
  )

  // Then
  assert.deepEqual(
    filtered.map((record) => record.id),
    ['song-1']
  )
})

test('OP対象でジャンルが対象外の楽曲は除外する', () => {
  // Given
  const records = [createRecord({ id: 'song-1', difficulty: 'MASTER' })]
  const songs = [
    createSong({
      id: 'song-1',
      genre: 'ANIME',
      op_target_difficulty: 'MASTER',
      charts: { MASTER: { const: 14, is_const_unknown: false, notes: null } },
    }),
  ]
  const masterData = {
    genres: [{ id: 1, name: 'POPS', short_name: 'POPS' }],
    difficulties: [],
    versions: [],
    name_folders: [],
    account_types: [],
    rating_bands: [],
    achievement_types: [],
    possessions: [],
  }

  // When
  const filtered = filterRecordsByAttributes(
    records,
    { chart_target: 'OP_TARGET', genre: [1] },
    masterData,
    songs,
    []
  )

  // Then
  assert.deepEqual(filtered, [])
})

test('OP対象でバージョンが対象外の楽曲は除外する', () => {
  // Given
  const records = [createRecord({ id: 'song-1', difficulty: 'MASTER' })]
  const songs = [
    createSong({
      id: 'song-1',
      release: '2024-06-01',
      op_target_difficulty: 'MASTER',
      charts: { MASTER: { const: 14, is_const_unknown: false, notes: null } },
    }),
  ]
  const masterData = {
    genres: [],
    difficulties: [],
    versions: [],
    name_folders: [],
    account_types: [],
    rating_bands: [],
    achievement_types: [],
    possessions: [],
  }
  const versions = [
    { id: 1, name: 'v1', short_name: 'v1', released_at: '2024-01-01T00:00:00Z' },
    { id: 2, name: 'v2', short_name: 'v2', released_at: '2025-01-01T00:00:00Z' },
  ]

  // When
  const filtered = filterRecordsByAttributes(
    records,
    { chart_target: 'OP_TARGET', ver: [2] },
    masterData,
    songs,
    versions
  )

  // Then
  assert.deepEqual(filtered, [])
})

test('譜面定数が下限と等しいレコードは除外しない', () => {
  // Given
  const records = [createRecord({ id: 'song-1', const: 14 })]
  const masterData = {
    genres: [],
    difficulties: [],
    versions: [],
    name_folders: [],
    account_types: [],
    rating_bands: [],
    achievement_types: [],
    possessions: [],
  }

  // When
  const filtered = filterRecordsByAttributes(records, { const: { min: 14 } }, masterData, [], [])

  // Then
  assert.deepEqual(
    filtered.map((record) => record.id),
    ['song-1']
  )
})

test('譜面定数が上限と等しいレコードは除外しない', () => {
  // Given
  const records = [createRecord({ id: 'song-1', const: 14 })]
  const masterData = {
    genres: [],
    difficulties: [],
    versions: [],
    name_folders: [],
    account_types: [],
    rating_bands: [],
    achievement_types: [],
    possessions: [],
  }

  // When
  const filtered = filterRecordsByAttributes(records, { const: { max: 14 } }, masterData, [], [])

  // Then
  assert.deepEqual(
    filtered.map((record) => record.id),
    ['song-1']
  )
})

test('譜面定数が上限を超えるレコードは除外する', () => {
  // Given
  const records = [createRecord({ id: 'song-1', const: 15 })]
  const masterData = {
    genres: [],
    difficulties: [],
    versions: [],
    name_folders: [],
    account_types: [],
    rating_bands: [],
    achievement_types: [],
    possessions: [],
  }

  // When
  const filtered = filterRecordsByAttributes(records, { const: { max: 14 } }, masterData, [], [])

  // Then
  assert.deepEqual(filtered, [])
})

test('コンボランプが目標と等しい譜面を達成として数える', () => {
  // Given
  const records = [createRecord({ id: 'song-1', combo_lamp: 'FULL COMBO' })]
  const goal = createGoal({
    achievement_type: 'combolamp_count',
    achievement_params: { lamp: 'FC' },
  })

  // When
  const progress = calculateGoalProgress(goal, records, [])

  // Then
  assert.equal(progress.current, 1)
  assert.equal(progress.target, 1)
  assert.equal(progress.achieved, true)
})

test('FULL CHAIN目標は指定種別と一致する1件を数える', () => {
  // Given
  const records = [createRecord({ id: 'song-1', full_chain: 'FULL CHAIN GOLD' })]
  const goal = createGoal({
    achievement_type: 'fullchain_count',
    achievement_params: { lamp: 'GOLD', count: 1 },
  })

  // When
  const progress = calculateGoalProgress(goal, records, [])

  // Then
  assert.equal(progress.current, 1)
  assert.equal(progress.target, 1)
  assert.equal(progress.achieved, true)
})

test('OVER POWER合計目標の成果パラメータがnullでも理論値を目標値にする', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'overpower_value',
    achievement_params: null as unknown as GoalDTO['achievement_params'],
  })

  // When
  const progress = calculateGoalProgress(goal, [], [])

  // Then
  assert.equal(progress.current, 0)
  assert.equal(progress.target, 0)
  assert.equal(progress.targetCount, 0)
})

test('OVER POWER達成率は理論値が0の場合は現在値を0にする', () => {
  // Given
  const goal = createGoal({
    achievement_type: 'overpower_percent',
    achievement_params: { total: 50 },
  })

  // When
  const progress = calculateGoalProgress(goal, [], [])

  // Then
  assert.equal(progress.current, 0)
  assert.equal(progress.target, 50)
  assert.equal(progress.targetCount, 0)
})

test('OVER POWER達成率が目標0の場合は微小な現在値でも達成率100%になる', () => {
  // Given: 2譜面で理論値合計170、現在値合計1のため現在値は約0.59%
  const records = [
    createRecord({ id: 'song-1', difficulty: 'MASTER', overpower: 1 }),
    createRecord({ id: 'song-2', difficulty: 'MASTER', overpower: 0 }),
  ]
  const songs = [
    createSong({
      id: 'song-1',
      op_target_difficulty: 'MASTER',
      charts: { MASTER: { const: 14, is_const_unknown: false, notes: null } },
    }),
    createSong({
      id: 'song-2',
      op_target_difficulty: 'MASTER',
      charts: { MASTER: { const: 14, is_const_unknown: false, notes: null } },
    }),
  ]
  const goal = createGoal({
    achievement_type: 'overpower_percent',
    achievement_params: { total: 0 },
  })

  // When
  const progress = calculateGoalProgress(goal, records, songs)

  // Then
  assert.equal(progress.current, 0.5882352941176471)
  assert.equal(progress.target, 0)
  assert.equal(progress.percent, 100)
  assert.equal(progress.achieved, true)
})

test('OVER POWER合計が目標値ちょうどなら浮動小数点誤差があっても達成になる', () => {
  // Given: 0.086を5回加算すると0.42999999999999994になり、目標値の0.43を下回る
  const ids = Array.from({ length: 5 }, (_, index) => `song-${index}`)
  const records = ids.map((id) => createRecord({ id, difficulty: 'MASTER', overpower: 0.086 }))
  const songs = ids.map((id) =>
    createSong({
      id,
      op_target_difficulty: 'MASTER',
      charts: { MASTER: { const: 14, is_const_unknown: false, notes: null } },
    })
  )
  const goal = createGoal({
    achievement_type: 'overpower_value',
    achievement_params: { total: 0.43 },
  })

  // When
  const progress = calculateGoalProgress(goal, records, songs)

  // Then
  assert.equal(progress.current, 0.43)
  assert.equal(progress.achieved, true)
})

test('OVER POWER目標は計算誤差が出る境界でも、届いた場合だけ達成になる', () => {
  const cases: {
    name: string
    maxop: number
    overpower: number
    goal: Pick<GoalDTO, 'achievement_type' | 'achievement_params'>
    achieved: boolean
  }[] = [
    {
      name: '残りOP指定の目標値ちょうど（目標値は225.42000000000002になる）',
      maxop: 85,
      overpower: 75.14,
      goal: { achievement_type: 'overpower_value', achievement_params: { remaining: 29.58 } },
      achieved: true,
    },
    {
      name: '残りOP指定の目標値に0.003足りない',
      maxop: 85,
      overpower: 75.139,
      goal: { achievement_type: 'overpower_value', achievement_params: { remaining: 29.58 } },
      achieved: false,
    },
    {
      name: '達成率の目標値ちょうど（達成率は98.99999999999999になる）',
      maxop: 61,
      overpower: 60.39,
      goal: { achievement_type: 'overpower_percent', achievement_params: { total: 99 } },
      achieved: true,
    },
    {
      name: '達成率の目標値にわずかに足りない',
      maxop: 61,
      overpower: 60.389,
      goal: { achievement_type: 'overpower_percent', achievement_params: { total: 99 } },
      achieved: false,
    },
  ]
  for (const { name, maxop, overpower, goal, achieved } of cases) {
    // Given: 同じ理論値・現在値の3譜面
    const ids = ['song-1', 'song-2', 'song-3']
    const records = ids.map((id) => createRecord({ id, difficulty: 'MASTER', overpower }))
    const songs = ids.map((id) =>
      createSong({
        id,
        maxop,
        op_target_difficulty: 'MASTER',
        charts: { MASTER: { const: maxop / 5 - 3, is_const_unknown: false, notes: null } },
      })
    )

    // When
    const progress = calculateGoalProgress(createGoal(goal), records, songs)

    // Then
    assert.equal(progress.achieved, achieved, name)
  }
})

test('割合指定の件数目標は端数の有無どおりに達成を判定すること', () => {
  // Given: 250譜面のうち161譜面が目標スコアへ到達している
  const records = Array.from({ length: 250 }, (_, index) =>
    createRecord({ id: `song-${index}`, score: index < 161 ? 1_000_000 : 900_000 })
  )
  const createPercentGoal = (percent: number) =>
    createGoal({ achievement_params: { score: 1_000_000, percent } })

  // When
  const exact = calculateGoalProgress(createPercentGoal(64.4), records, [])
  const above = calculateGoalProgress(createPercentGoal(64.41), records, [])

  // Then
  assert.deepEqual([exact.target, exact.percent, exact.achieved], [161, 100, true])
  assert.deepEqual([above.target, above.achieved], [162, false])
})

test('割合指定の総スコア目標は浮動小数点誤差で1点多くならないこと', () => {
  // Given: 理論値合計に割合を掛けるとちょうど整数になる
  const goal = createGoal({
    achievement_type: 'total_score',
    achievement_params: { percent: 4.03 },
  })
  const records = [createRecord({})]

  // When
  const progress = calculateGoalProgress(goal, records, [])

  // Then
  assert.equal(progress.target, 40703)
})
