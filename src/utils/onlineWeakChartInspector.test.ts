import assert from 'node:assert/strict'
import test from 'node:test'
import type { PlayerRecordDTO } from '../types/api'
import type { ChartScoresResponse } from '../types/chartScores'
import {
  compareRecordsWithRatingBand,
  filterOnlineWeakChartEntries,
  filterOnlineWeakChartTableEntries,
  formatOnlineWeakChartTooltipDetail,
  isWeakChartDifficultySelected,
  ONLINE_WEAK_CHART_OP_TARGET_FILTER,
  ONLINE_WEAK_CHART_TABLE_FILTER,
  type OnlineWeakChartFilter,
  resolveOnlineWeakChartScoreDifficulties,
  sortOnlineWeakChartEntries,
} from './onlineWeakChartInspector'
import { toggleOverPowerTargetDifficulty } from './overPowerTargetDifficultyToggle'

const record = (changes: Partial<PlayerRecordDTO>): PlayerRecordDTO =>
  ({
    id: 'song-1',
    difficulty: 'MASTER',
    score: 1005000,
    is_played: true,
    ...changes,
  }) as PlayerRecordDTO

test('選択レート帯の平均があるプレイ済み譜面だけを差分へ変換する', () => {
  // Given: MASTERの平均は小数で、ULTIMAと未プレイ譜面は比較できない。
  const snapshots: ChartScoresResponse[] = [
    {
      generated_at: '2026-09-17T00:00:00+09:00',
      difficulty: 'MASTER',
      charts: [
        {
          song_id: 'song-1',
          scores: [
            { rating_band: 'ALL', average_score: 1006000, median_score: 1006000 },
            { rating_band: '16.0', average_score: 1007000.75, median_score: 1007100 },
          ],
        },
        {
          song_id: 'song-2',
          scores: [{ rating_band: '16.0', average_score: null, median_score: null }],
        },
      ],
    },
  ]

  // When: 選択レート帯と照合する。
  const result = compareRecordsWithRatingBand(
    [
      record({}),
      record({ id: 'song-2' }),
      record({ id: 'song-1', difficulty: 'ULTIMA' }),
      record({ id: 'song-1', is_played: false }),
    ],
    snapshots,
    '16.0'
  )

  // Then: 対応する平均を切り捨て、負の差を返す。
  assert.equal(result.length, 1)
  assert.equal(result[0].averageScore, 1007000.75)
  assert.equal(result[0].difference, -2000)
})

test('FAILEDの記録はレート帯平均と比べず、CLEAR以上の記録は比べる', () => {
  // Given: 平均がある譜面に、FAILED・CLEAR・HARDの記録がある。
  const snapshots: ChartScoresResponse[] = [
    {
      generated_at: '2026-09-17T00:00:00+09:00',
      difficulty: 'MASTER',
      charts: ['failed', 'clear', 'hard'].map((song_id) => ({
        song_id,
        scores: [{ rating_band: '16.0', average_score: 1000000, median_score: 1000000 }],
      })),
    },
  ]

  // When: 選択レート帯と照合する。
  const result = compareRecordsWithRatingBand(
    [
      record({ id: 'failed', clear_lamp: 'FAILED' }),
      record({ id: 'clear', clear_lamp: 'CLEAR' }),
      record({ id: 'hard', clear_lamp: 'HARD' }),
    ],
    snapshots,
    '16.0'
  )

  // Then: FAILEDの記録だけが比較対象から外れる。
  assert.deepEqual(
    result.map(({ record }) => record.id),
    ['clear', 'hard']
  )
})

test('Onlineの表示条件は難易度と譜面定数を絞り、表では点差を制限しない', () => {
  // Given: 境界値と範囲外の比較結果。
  const entries = [
    {
      record: record({ const: 14, difficulty: 'MASTER' }),
      averageScore: 1000000,
      difference: -10000,
    },
    {
      record: record({ const: 15, difficulty: 'ULTIMA' }),
      averageScore: 1000000,
      difference: 10000,
    },
    { record: record({ const: 13.9 }), averageScore: 1000000, difference: 0 },
    { record: record({ const: 14 }), averageScore: 1000000, difference: -60000 },
    { record: record({ const: 14 }), averageScore: 1000000, difference: 60000 },
    { record: record({ const: 14, difficulty: 'EXPERT' }), averageScore: 1000000, difference: 0 },
  ]

  // When: 表示対象をMASTERとULTIMA、定数14～15、散布図の縦軸を±10000にする。
  const filter: OnlineWeakChartFilter = {
    difficulties: ['MASTER', 'ULTIMA'],
    displayScoreRange: 10000,
    constMin: 14,
    constMax: 15,
    genres: null,
    versions: null,
    nameFolders: null,
  }
  const result = filterOnlineWeakChartEntries(entries, filter)

  // Then: 点差±60000の譜面も表の対象に残り、難易度と定数の範囲外は除外する。
  assert.deepEqual(result, [entries[0], entries[1], entries[3], entries[4]])
})

test('理論値OP対象では現在のOP対象フラグではなく楽曲マスタの対象難易度を使う', () => {
  // Given: 現在のOP対象と理論値OP対象が反対になっている2曲。
  const entries = [
    {
      record: record({ id: 'song-1', difficulty: 'MASTER', const: 14, is_op_target: true }),
      averageScore: 1000000,
      difference: 0,
    },
    {
      record: record({ id: 'song-1', difficulty: 'ULTIMA', const: 15, is_op_target: false }),
      averageScore: 1000000,
      difference: 0,
    },
    {
      record: record({ id: 'song-2', difficulty: 'MASTER', const: 14.5, is_op_target: false }),
      averageScore: 1000000,
      difference: 0,
    },
    {
      record: record({ id: 'song-2', difficulty: 'ULTIMA', const: 14, is_op_target: true }),
      averageScore: 1000000,
      difference: 0,
    },
  ]
  const targetDifficultyBySongId = new Map([
    ['song-1', 'ULTIMA'] as const,
    ['song-2', 'MASTER'] as const,
  ])

  // When: 理論値OP対象だけに絞り込む。
  const result = filterOnlineWeakChartEntries(
    entries,
    {
      difficulties: [ONLINE_WEAK_CHART_OP_TARGET_FILTER],
      constMin: 1,
      constMax: 16,
      genres: null,
      versions: null,
      nameFolders: null,
    },
    undefined,
    targetDifficultyBySongId
  )

  // Then: 各曲の楽曲マスタが示す難易度だけが残る。
  assert.deepEqual(
    result.map(({ record: currentRecord }) => `${currentRecord.id}:${currentRecord.difficulty}`),
    ['song-1:ULTIMA', 'song-2:MASTER']
  )
})

test('理論値OP対象では対象難易度を解決できないレコードを除外する', () => {
  // Given: 対象難易度なしと楽曲マスタなしの比較結果。
  const entries = [
    {
      record: record({ id: 'without-target', difficulty: 'MASTER', const: 14 }),
      averageScore: 1000000,
      difference: 0,
    },
    {
      record: record({ id: 'missing-song', difficulty: 'MASTER', const: 14 }),
      averageScore: 1000000,
      difference: 0,
    },
  ]
  const targetDifficultyBySongId = new Map([['other-song', 'ULTIMA'] as const])

  // When: 理論値OP対象だけに絞り込む。
  const result = filterOnlineWeakChartEntries(
    entries,
    {
      difficulties: [ONLINE_WEAK_CHART_OP_TARGET_FILTER],
      constMin: 1,
      constMax: 16,
      genres: null,
      versions: null,
      nameFolders: null,
    },
    undefined,
    targetDifficultyBySongId
  )

  // Then: フォールバックせず全件が除外される。
  assert.deepEqual(result, [])
})

test('理論値OP対象と通常難易度は排他選択になる', () => {
  // Given: MASTERとULTIMAを選択中。
  const selected = ['MASTER', 'ULTIMA'] as const

  // When: 理論値OP対象を選び、解除後にMASTERを選び直す。
  const opTargetSelected = toggleOverPowerTargetDifficulty(
    selected,
    ONLINE_WEAK_CHART_OP_TARGET_FILTER
  )
  const opTargetCleared = toggleOverPowerTargetDifficulty(
    opTargetSelected,
    ONLINE_WEAK_CHART_OP_TARGET_FILTER
  )
  const masterSelected = toggleOverPowerTargetDifficulty(opTargetSelected, 'MASTER')

  // Then: 理論値OP対象は単独選択となり、解除と通常難易度への切り替えができる。
  assert.deepEqual(opTargetSelected, [ONLINE_WEAK_CHART_OP_TARGET_FILTER])
  assert.deepEqual(opTargetCleared, [])
  assert.deepEqual(masterSelected, ['MASTER'])
})

test('理論値OP対象の平均スコア取得難易度はMASTERとULTIMAになる', () => {
  // Given: 理論値OP対象だけを選択している。

  // When: 静的スコア統計の取得難易度を解決する。
  const result = resolveOnlineWeakChartScoreDifficulties([ONLINE_WEAK_CHART_OP_TARGET_FILTER])

  // Then: MASTERとULTIMAだけを取得対象にする。
  assert.deepEqual(result, ['MASTER', 'ULTIMA'])
})

test('通常難易度の平均スコア取得難易度は選択順ではなく正規順になる', () => {
  // Given: MASTERとEXPERTを選択している。

  // When: 静的スコア統計の取得難易度を解決する。
  const result = resolveOnlineWeakChartScoreDifficulties(['MASTER', 'EXPERT'])

  // Then: 正規順のEXPERTとMASTERだけを取得対象にする。
  assert.deepEqual(result, ['EXPERT', 'MASTER'])
})

test('Onlineのジャンルとバージョンは表示時の属性フィルタとして適用する', () => {
  // Given: 両条件一致、ジャンルだけ不一致、バージョンだけ不一致、属性不明の譜面。
  const entries = [
    { record: record({ id: 'song-p', const: 14 }), averageScore: 1000000, difference: 0 },
    { record: record({ id: 'genre-mismatch', const: 14 }), averageScore: 1000000, difference: 0 },
    { record: record({ id: 'version-mismatch', const: 14 }), averageScore: 1000000, difference: 0 },
    {
      record: record({ id: 'song-unknown', const: 14 }),
      averageScore: 1000000,
      difference: 0,
    },
  ]
  const attributesBySongId = new Map([
    ['song-p', { genre: 'POPS & ANIME', version: 'CHUNITHM', nameFolder: 'A' }],
    ['genre-mismatch', { genre: 'niconico', version: 'CHUNITHM', nameFolder: 'KA' }],
    ['version-mismatch', { genre: 'POPS & ANIME', version: 'CHUNITHM PLUS', nameFolder: 'A' }],
  ])

  // When: ジャンルとバージョンを指定して表示対象を絞る。
  const result = filterOnlineWeakChartEntries(
    entries,
    {
      difficulties: ['MASTER'],
      constMin: 1,
      constMax: 16,
      genres: ['POPS & ANIME'],
      versions: ['CHUNITHM'],
      nameFolders: null,
    },
    attributesBySongId
  )

  // Then: 片方だけの不一致もそれぞれ除外され、両条件に一致する譜面だけが残る。
  assert.deepEqual(result, [entries[0]])
})

test('Onlineの楽曲名順は表示時の属性フィルタとして適用する', () => {
  // Given: 比較結果と楽曲マスタ由来の属性。
  const entries = [
    { record: record({ id: 'song-a', const: 14 }), averageScore: 1000000, difference: 0 },
    { record: record({ id: 'song-ka', const: 14 }), averageScore: 1000000, difference: 0 },
    {
      record: record({ id: 'song-unknown', const: 14 }),
      averageScore: 1000000,
      difference: 0,
    },
  ]
  const attributesBySongId = new Map([
    ['song-a', { genre: 'POPS & ANIME', version: 'CHUNITHM', nameFolder: 'A' }],
    ['song-ka', { genre: 'POPS & ANIME', version: 'CHUNITHM', nameFolder: 'KA' }],
  ])

  // When: 楽曲名順だけを指定して表示対象を絞る。
  const result = filterOnlineWeakChartEntries(
    entries,
    {
      difficulties: ['MASTER'],
      constMin: 1,
      constMax: 16,
      genres: null,
      versions: null,
      nameFolders: ['KA'],
    },
    attributesBySongId
  )

  // Then: 選択したフォルダの譜面だけが残り、不明な楽曲は除外される。
  assert.deepEqual(result, [entries[1]])
})

test('比較表は平均以上と平均未満を点差の境界を含めて絞り込む', () => {
  // Given: 平均未満、平均と同値、平均以上の比較結果。
  const entries = [
    { record: record({ id: 'below' }), averageScore: 1005000, difference: -1 },
    { record: record({ id: 'equal' }), averageScore: 1005000, difference: 0 },
    { record: record({ id: 'above' }), averageScore: 1005000, difference: 1 },
  ]

  // When: 比較表の各表示条件で絞り込む。
  const all = filterOnlineWeakChartTableEntries(entries, ONLINE_WEAK_CHART_TABLE_FILTER.all)
  const aboveAverage = filterOnlineWeakChartTableEntries(
    entries,
    ONLINE_WEAK_CHART_TABLE_FILTER.aboveAverage
  )
  const belowAverage = filterOnlineWeakChartTableEntries(
    entries,
    ONLINE_WEAK_CHART_TABLE_FILTER.belowAverage
  )

  // Then: 同値は平均以上に含み、平均未満とは分かれる。
  assert.deepEqual(all, entries)
  assert.deepEqual(
    aboveAverage.map(({ record: currentRecord }) => currentRecord.id),
    ['equal', 'above']
  )
  assert.deepEqual(
    belowAverage.map(({ record: currentRecord }) => currentRecord.id),
    ['below']
  )
})

test('Onlineのツールチップを譜面情報と差分の簡潔な形式へ整形する', () => {
  // Given: 指定された表示例に対応するMASTER譜面。
  const chart = record({ const: 14.1, score: 1008906 })

  // When: ツールチップの譜面情報を整形する。
  const result = formatOnlineWeakChartTooltipDetail(chart, -1020)

  // Then: ラベルを省いた指定形式になる。
  assert.equal(result, 'MASTER 14.1 / 1,008,906 (-1,020)')
})

for (const { key, name, direction, expected } of [
  {
    key: 'title',
    name: '曲名の昇順',
    direction: 'asc',
    expected: ['song-a', 'song-b', 'song-d', 'song-c'],
  },
  {
    key: 'title',
    name: '曲名の降順',
    direction: 'desc',
    expected: ['song-c', 'song-d', 'song-b', 'song-a'],
  },
  {
    key: 'difficulty',
    name: '難易度の昇順',
    direction: 'asc',
    expected: ['song-b', 'song-d', 'song-a', 'song-c'],
  },
  {
    key: 'difficulty',
    name: '難易度の降順',
    direction: 'desc',
    expected: ['song-c', 'song-a', 'song-d', 'song-b'],
  },
  {
    key: 'const',
    name: '譜面定数の昇順',
    direction: 'asc',
    expected: ['song-b', 'song-d', 'song-a', 'song-c'],
  },
  {
    key: 'const',
    name: '譜面定数の降順',
    direction: 'desc',
    expected: ['song-c', 'song-a', 'song-d', 'song-b'],
  },
  {
    key: 'score',
    name: 'スコアの昇順',
    direction: 'asc',
    expected: ['song-d', 'song-c', 'song-a', 'song-b'],
  },
  {
    key: 'score',
    name: 'スコアの降順',
    direction: 'desc',
    expected: ['song-b', 'song-a', 'song-c', 'song-d'],
  },
  {
    key: 'averageScore',
    name: '平均の昇順',
    direction: 'asc',
    expected: ['song-b', 'song-d', 'song-c', 'song-a'],
  },
  {
    key: 'averageScore',
    name: '平均の降順',
    direction: 'desc',
    expected: ['song-a', 'song-c', 'song-d', 'song-b'],
  },
  {
    key: 'difference',
    name: '点差の昇順',
    direction: 'asc',
    expected: ['song-d', 'song-c', 'song-a', 'song-b'],
  },
  {
    key: 'difference',
    name: '点差の降順',
    direction: 'desc',
    expected: ['song-b', 'song-c', 'song-a', 'song-d'],
  },
] as const) {
  test(`Onlineの比較表は${name}で並び、同値は入力順を保つこと`, () => {
    // Given: 曲名、難易度、定数、スコア、平均、点差が異なる比較結果。
    const entries = [
      {
        record: record({
          id: 'song-c',
          title: 'Gamma',
          difficulty: 'ULTIMA',
          const: 15,
          score: 1004000,
        }),
        averageScore: 1005000,
        difference: -1000,
      },
      {
        record: record({
          id: 'song-a',
          title: 'Alpha',
          difficulty: 'MASTER',
          const: 14,
          score: 1005000,
        }),
        averageScore: 1006000,
        difference: -1000,
      },
      {
        record: record({
          id: 'song-b',
          title: 'Beta',
          difficulty: 'ADVANCED',
          const: 13,
          score: 1007000,
        }),
        averageScore: 1004000,
        difference: 3000,
      },
      {
        record: record({
          id: 'song-d',
          title: 'Delta',
          difficulty: 'EXPERT',
          const: 13.5,
          score: 1000000,
        }),
        averageScore: 1004500,
        difference: -4500,
      },
    ]

    // When: 指定した列と方向でソートする。
    const result = sortOnlineWeakChartEntries(entries, key, direction)

    // Then: 各列の順序に並び、点差が同じsong-cとsong-aは入力順を保つ。
    assert.deepEqual(
      result.map(({ record: currentRecord }) => currentRecord.id),
      expected
    )
  })
}

test('Onlineの比較表の難易度ソートはゲーム内の難易度順になること', () => {
  // Given: アルファベット順ではADVANCEDがBASICより前になる難易度の組み合わせ。
  const entries = (['MASTER', 'ADVANCED', 'ULTIMA', 'BASIC', 'EXPERT'] as const).map(
    (difficulty) => ({
      record: record({ id: `song-${difficulty}`, difficulty }),
      averageScore: 1006000,
      difference: -1000,
    })
  )

  // When: 難易度列で昇順・降順にソートする。
  const ascending = sortOnlineWeakChartEntries(entries, 'difficulty', 'asc')
  const descending = sortOnlineWeakChartEntries(entries, 'difficulty', 'desc')

  // Then: BASIC → ADVANCED → EXPERT → MASTER → ULTIMA の順（降順はその逆）に並ぶ。
  assert.deepEqual(
    ascending.map(({ record: currentRecord }) => currentRecord.difficulty),
    ['BASIC', 'ADVANCED', 'EXPERT', 'MASTER', 'ULTIMA']
  )
  assert.deepEqual(
    descending.map(({ record: currentRecord }) => currentRecord.difficulty),
    ['ULTIMA', 'MASTER', 'EXPERT', 'ADVANCED', 'BASIC']
  )
})

test('難易度の選択判定は、理論値OP対象では楽曲マスタの対象難易度だけを含める', () => {
  // Given: ULTIMAが理論値OP対象の曲と、MASTERが理論値OP対象の曲がある。
  const targetDifficultyBySongId = new Map([
    ['ultima-song', 'ULTIMA' as const],
    ['master-song', 'MASTER' as const],
  ])

  // When: 理論値OP対象と、通常難易度のMASTERでそれぞれ判定する。
  const opTarget = [
    { id: 'ultima-song', difficulty: 'MASTER' as const },
    { id: 'ultima-song', difficulty: 'ULTIMA' as const },
    { id: 'master-song', difficulty: 'MASTER' as const },
  ].map((record) =>
    isWeakChartDifficultySelected(
      record,
      [ONLINE_WEAK_CHART_OP_TARGET_FILTER],
      targetDifficultyBySongId
    )
  )
  const masterOnly = isWeakChartDifficultySelected(
    { id: 'ultima-song', difficulty: 'MASTER' },
    ['MASTER'],
    targetDifficultyBySongId
  )

  // Then: 理論値OP対象では対象難易度の譜面だけ、通常難易度では選んだ難易度の譜面を含める。
  assert.deepEqual(opTarget, [false, true, true])
  assert.equal(masterOnly, true)
})

test('通常難易度の選択解除は選んだ難易度だけを外すこと', () => {
  // Given: MASTERとEXPERTを選択中。
  const current = ['MASTER', 'EXPERT'] as const

  // When: MASTERの選択を外す。
  const result = toggleOverPowerTargetDifficulty(current, 'MASTER')

  // Then: EXPERTだけが残る。
  assert.deepEqual(result, ['EXPERT'])
})

test('ジャンル条件だけがある場合は属性で絞り込むこと', () => {
  // Given: ジャンルが一致する譜面と一致しない譜面。
  const entries = [
    { record: record({ id: 'song-p', const: 14 }), averageScore: 1000000, difference: 0 },
    { record: record({ id: 'genre-mismatch', const: 14 }), averageScore: 1000000, difference: 0 },
  ]
  const attributesBySongId = new Map([
    ['song-p', { genre: 'POPS & ANIME', version: 'CHUNITHM', nameFolder: 'A' }],
    ['genre-mismatch', { genre: 'niconico', version: 'CHUNITHM', nameFolder: 'A' }],
  ])

  // When: ジャンルだけを指定して表示対象を絞る。
  const result = filterOnlineWeakChartEntries(
    entries,
    {
      difficulties: ['MASTER'],
      constMin: 1,
      constMax: 16,
      genres: ['POPS & ANIME'],
      versions: null,
      nameFolders: null,
    },
    attributesBySongId
  )

  // Then: ジャンルが一致する譜面だけが残る。
  assert.deepEqual(result, [entries[0]])
})

test('バージョン条件だけがある場合は属性で絞り込むこと', () => {
  // Given: バージョンが一致する譜面と一致しない譜面。
  const entries = [
    { record: record({ id: 'song-p', const: 14 }), averageScore: 1000000, difference: 0 },
    { record: record({ id: 'version-mismatch', const: 14 }), averageScore: 1000000, difference: 0 },
  ]
  const attributesBySongId = new Map([
    ['song-p', { genre: 'POPS & ANIME', version: 'CHUNITHM', nameFolder: 'A' }],
    ['version-mismatch', { genre: 'POPS & ANIME', version: 'CHUNITHM PLUS', nameFolder: 'A' }],
  ])

  // When: バージョンだけを指定して表示対象を絞る。
  const result = filterOnlineWeakChartEntries(
    entries,
    {
      difficulties: ['MASTER'],
      constMin: 1,
      constMax: 16,
      genres: null,
      versions: ['CHUNITHM'],
      nameFolders: null,
    },
    attributesBySongId
  )

  // Then: バージョンが一致する譜面だけが残る。
  assert.deepEqual(result, [entries[0]])
})

test('ソート方向が未指定の場合は入力順を保つこと', () => {
  // Given: スコア昇順の比較結果。
  const entries = [
    { record: record({ id: 'low', score: 1004000 }), averageScore: 1005000, difference: -1000 },
    { record: record({ id: 'high', score: 1007000 }), averageScore: 1005000, difference: 2000 },
  ]

  // When: ソート列だけを指定して並べ替える。
  const result = sortOnlineWeakChartEntries(entries, 'score', null)

  // Then: 入力順を維持する。
  assert.deepEqual(
    result.map(({ record: currentRecord }) => currentRecord.id),
    ['low', 'high']
  )
})
