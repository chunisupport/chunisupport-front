import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import test from 'node:test'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

/**
 * ブラウザ向けSolidの実行条件で、更新差分の表示に使う楽曲の索引を検証する。
 *
 * 検証コードでは次の値を利用できる。
 * - `indexes`: 生成した索引。
 * - `setStandard` / `setWorldsend`: 取得状態を差し替えるSetter。同じ値でも通知する。
 * - `createSongs(count, title, charts)`: 公式IDの参照を `reads.count` へ数える楽曲マスタ。
 * - `createChange(idx, recordType, diff, score)`: 1譜面分の更新差分。
 *
 * @param script - 索引を操作する検証コード。
 * @returns 検証終了時に解決するPromise。
 */
const runSongIndexesTest = async (script: string): Promise<void> => {
  const { stderr } = await execFileAsync(process.execPath, [
    '--conditions=browser',
    '--import',
    './scripts/register-ts-extension-loader.mjs',
    '--disable-warning=ExperimentalWarning',
    '--input-type=module',
    '--eval',
    `
import assert from 'node:assert/strict'
import { createRoot, createSignal } from 'solid-js'
import { createRegisterScoreChangeListState } from './src/pages/register-score/createRegisterScoreChangeListState.ts'
import { createRegisterScoreSongIndexes } from './src/pages/register-score/createRegisterScoreSongIndexes.ts'
import {
  resolveRegisterScoreChartLevel,
  resolveRegisterScoreSongMetrics,
  resolveRegisterScoreSongSortValues,
  resolveRegisterScoreSongTitle,
} from './src/pages/register-score/registerScoreResolvers.ts'

const reads = { count: 0 }
const createSongs = (count, title, charts) =>
  Array.from({ length: count }, (_, index) => ({
    title: title + index,
    charts,
    get official_idx() {
      reads.count += 1
      return String(index)
    },
  }))
const createChange = (idx, recordType, diff, score) => ({
  record_type: recordType,
  change_type: 'new',
  idx: String(idx),
  diff,
  before: null,
  after: { score, clear_lamp: null, combo_lamp: null, full_chain: null },
})
const createResource = (state) => ({
  get error() { return state().error },
  get latest() { return state().latest },
})

const view = createRoot((dispose) => {
  const [standard, setStandard] = createSignal({}, { equals: false })
  const [worldsend, setWorldsend] = createSignal({}, { equals: false })
  const indexes = createRegisterScoreSongIndexes({
    songsResponse: createResource(standard),
    worldsendSongsResponse: createResource(worldsend),
  })
  return { dispose, indexes, setStandard, setWorldsend }
})
const { indexes, setStandard, setWorldsend } = view
${script}
view.dispose()
`,
  ])
  assert.equal(stderr, '')
}

test('楽曲の未取得時と取得失敗時は空の索引を返し、取得後は種別ごとに楽曲を引けること', async () => {
  await runSongIndexesTest(`
// Given: 楽曲をまだ取得していない状態。
assert.equal(indexes.standardSongsByIdx().size, 0)
assert.equal(indexes.worldsendSongsByIdx().size, 0)

// When: 同じ公式IDを持つ通常楽曲とWORLD'S END楽曲を取得する。
setStandard({ latest: { songs: createSongs(1, '通常', {}) } })
setWorldsend({ latest: { songs: createSongs(1, 'WE', {}) } })

// Then: 種別を混同せずに引ける。
assert.equal(indexes.standardSongsByIdx().get('0').title, '通常0')
assert.equal(indexes.worldsendSongsByIdx().get('0').title, 'WE0')

// When: 通常楽曲だけ取得に失敗する。
setStandard({ error: new Error('failed'), latest: { songs: createSongs(1, '通常', {}) } })

// Then: 通常楽曲だけが空になる。
assert.equal(indexes.standardSongsByIdx().size, 0)
assert.equal(indexes.worldsendSongsByIdx().size, 1)
`)
})

test('取得状態の通知だけでは索引を作り直さず、楽曲マスタの更新時に作り直すこと', async () => {
  await runSongIndexesTest(`
// Given: 取得済みの楽曲から作った索引。
const songs = createSongs(3, '更新前', {})
setStandard({ latest: { songs } })
const index = indexes.standardSongsByIdx()
const readsAfterIndexing = reads.count

// When: 楽曲配列を変えずに、再取得の開始と終了を通知する。
setStandard({ latest: { songs } })
setStandard({ latest: { songs } })

// Then: 同じ索引を使い続ける。
assert.equal(indexes.standardSongsByIdx(), index)
assert.equal(reads.count, readsAfterIndexing)

// When: 楽曲マスタが更新される。
setStandard({ latest: { songs: createSongs(3, '更新後', {}) } })

// Then: 新しい楽曲を引ける。
assert.equal(indexes.standardSongsByIdx().get('2').title, '更新後2')
`)
})

test('大量の差分を複数の更新で表示しても、楽曲マスタを走査するのは索引の作成時だけであること', async () => {
  await runSongIndexesTest(`
// Given: 各2,000曲のマスタと、全曲分の更新差分を持つ2件の更新。
const songCount = 2_000
setStandard({ latest: { songs: createSongs(songCount, '通常', { MASTER: { const: 14 } }) } })
setWorldsend({ latest: { songs: createSongs(songCount, 'WE', { WORLDSEND: { level_star: 5 } }) } })
const readsAfterIndexing = reads.count
const createUpdate = (baseScore) => [
  ...Array.from({ length: songCount }, (_, i) => createChange(i, 'standard', 'MASTER', baseScore + i * 10)),
  ...Array.from({ length: songCount }, (_, i) => createChange(i, 'worldsend', 'WE', baseScore)),
]

for (const changes of [createUpdate(980_000), createUpdate(985_000)]) {
  // When: 更新を切り替え、単曲レーティングの降順で全カードの表示値を解決する。
  createRoot((dispose) => {
    const list = createRegisterScoreChangeListState({
      changes: () => changes,
      resolveSongSortValues: (change) =>
        resolveRegisterScoreSongSortValues(change, indexes.standardSongsByIdx()),
      initialSortSettings: { primaryKey: 'singleRating', primaryDirection: 'desc' },
    })
    const cards = list.songChanges().map((change) => ({
      title: resolveRegisterScoreSongTitle(change, indexes.standardSongsByIdx(), indexes.worldsendSongsByIdx()),
      level: resolveRegisterScoreChartLevel(change, indexes.standardSongsByIdx(), indexes.worldsendSongsByIdx()),
      metrics: resolveRegisterScoreSongMetrics(change, indexes.standardSongsByIdx()),
    }))

    // Then: 通常楽曲はレーティング順、値のないWORLD'S ENDは入力順で末尾に並ぶ。
    const ratings = cards.slice(0, songCount).map((card) => card.metrics.after.singleRating)
    assert.deepEqual(ratings, ratings.toSorted((left, right) => right - left))
    assert.ok(ratings[0] > ratings.at(-1))
    assert.equal(cards[0].level, '14')
    assert.deepEqual(
      cards.slice(songCount),
      Array.from({ length: songCount }, (_, i) => ({ title: 'WE' + i, level: '★5', metrics: null }))
    )
    dispose()
  })
}

// Then: 索引の作成後は、差分の件数や更新の切り替えによらず公式IDを走査しない。
assert.ok(readsAfterIndexing > 0)
assert.equal(reads.count, readsAfterIndexing)
`)
})
