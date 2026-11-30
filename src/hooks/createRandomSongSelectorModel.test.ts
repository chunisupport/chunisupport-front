import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import test from 'node:test'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

/**
 * ブラウザ向けのSolidで、画面の状態遷移をDOMや通信なしで検証する。
 * @param script - モデルの操作とアサーション。
 * @returns 検証完了時に解決するPromise。
 */
const runModelTest = async (script: string): Promise<void> => {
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
import {
  RANDOM_SONG_RESULTS_STORAGE_KEY as storageKey,
  RANDOM_SONG_SELECTOR_VALIDATION as messages,
} from './src/constants/randomSongSelector.ts'
import { createRandomSongSelectorModel } from './src/hooks/createRandomSongSelectorModel.ts'
import { createRandomSongCandidateKey } from './src/utils/randomSongSelector.ts'

const versions = [
  { id: 1, name: 'CHUNITHM NEW', short_name: 'NEW', released_at: '2021-11-04' },
]
const songs = [
  {
    id: 'song-a',
    genre: 'ORIGINAL',
    release: '2021-11-04',
    op_target_difficulty: 'MASTER',
    charts: { MASTER: { const: 13.7 } },
  },
  {
    id: 'song-b',
    genre: 'VARIETY',
    release: '2021-11-04',
    op_target_difficulty: 'MASTER',
    charts: { MASTER: { const: 14.2 } },
  },
]
const records = [{ id: 'song-a', difficulty: 'MASTER', is_played: true, score: 1000000 }]
const stored = new Map()
Object.defineProperty(globalThis, 'sessionStorage', {
  configurable: true,
  value: {
    getItem: (key) => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
    removeItem: (key) => stored.delete(key),
  },
})

const setup = ({ loaded = true, goals = [] } = {}) => createRoot((dispose) => {
  const [allSongs, setSongs] = createSignal(loaded ? songs : [])
  const [allVersions, setVersions] = createSignal(loaded ? versions : undefined)
  const model = createRandomSongSelectorModel({
    songs: allSongs,
    versions: allVersions,
    recordData: () => ({ records, bestRecords: records }),
    favoriteSongIds: () => new Set(['song-a']),
    goalData: () => ({ goals, options: { difficulties: [], genres: [] } }),
  })
  return { model, setSongs, setVersions, dispose }
})
${script}
`,
  ])
  assert.equal(stderr, '')
}

test('楽曲とバージョンが揃うと初期条件と保存済みの選曲結果を一度だけ復元する', async () => {
  await runModelTest(`
// Given: 楽曲・バージョンは読込中で、旧データを含む選曲結果が保存されている。
const previousResults = '["song-b:MASTER",42,"deleted:MASTER"]'
stored.set(storageKey, previousResults)
const { model, setSongs, setVersions, dispose } = setup({ loaded: false })
assert.deepEqual(model.results.results(), [])
assert.equal(stored.get(storageKey), previousResults)

// When: 楽曲とバージョンの読込が完了する。
setSongs(songs)
assert.deepEqual(model.results.results(), [])
setVersions(versions)

// Then: 既定の条件と、現在も存在する譜面だけが復元される。
assert.deepEqual(model.basic.selectedGenres(), ['ORIGINAL', 'VARIETY'])
assert.deepEqual(model.basic.selectedDifficulties(), ['MASTER', 'ULTIMA'])
assert.equal(model.basic.selectedVersions(), null)
assert.deepEqual(model.results.results().map(createRandomSongCandidateKey), ['song-b:MASTER'])
assert.equal(stored.get(storageKey), '["song-b:MASTER"]')

// 楽曲の再取得で、利用者が変更した条件や結果は上書きされない。
model.basic.setSelectedGenres(['ORIGINAL'])
setSongs([...songs])
assert.deepEqual(model.basic.selectedGenres(), ['ORIGINAL'])
assert.deepEqual(model.results.results().map(createRandomSongCandidateKey), ['song-b:MASTER'])
dispose()
`)
})

test('無効な倍率では抽選せず、抽選とクリアで結果の保存状態を更新する', async () => {
  await runModelTest(`
// Given: 片方の定数を無効化し、難易度倍率に不正値を入力する。
const { model, dispose } = setup()
model.basic.setCount('1')
model.weights.handleConstWeightEnabledChange('13.7', false)
model.weights.handleDifficultyWeightChange('MASTER', '-1')

// When: 無効な倍率のまま選曲する。
model.handleDraw()

// Then: エラーが表示され、結果は変わらない。
assert.equal(model.validationMessage(), messages.invalidWeightMessage)
assert.deepEqual(model.results.results(), [])
assert.equal(stored.has(storageKey), false)

// 有効な倍率に直すと、対象の譜面だけが抽選され、次回の表示用に保存される。
model.weights.handleDifficultyWeightChange('MASTER', '2')
model.handleDraw()
assert.deepEqual(model.results.results().map(createRandomSongCandidateKey), ['song-b:MASTER'])
assert.equal(stored.get(storageKey), '["song-b:MASTER"]')

// クリアすると基本条件・レコード条件・重み・結果が初期状態へ戻る。
model.record.setPlayStatus('played')
model.results.setShowRecord(false)
model.handleReset()
assert.equal(model.basic.count(), '3')
assert.equal(model.record.isRecordFilterActive(), false)
assert.equal(model.results.shouldShowRecord(), true)
assert.equal(model.weights.difficultyWeights().MASTER, '1')
assert.equal(model.weights.constWeightEnabled()['13.7'], true)
assert.equal(model.filteredCandidates().length, 2)
assert.deepEqual(model.results.results(), [])
assert.equal(stored.has(storageKey), false)
dispose()
`)
})

test('保存済み目標の適用と解除で候補と倍率の検証が切り替わる', async () => {
  await runModelTest(`
// Given: 基本条件はお気に入りだけとし、無効な倍率を設定する。
const goal = {
  id: 1,
  achievement_type: 'score_count',
  achievement_params: { score: 1000000, count: 1 },
  attributes: {},
}
const { model, dispose } = setup({ goals: [goal] })
model.basic.setFavoriteOnly(true)
model.weights.handleDifficultyWeightChange('MASTER', '-1')
assert.deepEqual(model.filteredCandidates().map(createRandomSongCandidateKey), ['song-a:MASTER'])

// When: 保存済み目標を選択して抽選する。
model.goal.setSelectedGoalId(goal.id)
model.handleDraw()

// Then: 基本条件と倍率から独立して、目標を未達成の譜面だけが選ばれる。
assert.equal(model.validationMessage(), null)
assert.deepEqual(model.results.results().map(createRandomSongCandidateKey), ['song-b:MASTER'])

// 目標を解除すると、元の絞り込みと入力エラーが復帰する。
model.goal.setSelectedGoalId(null)
assert.deepEqual(model.filteredCandidates().map(createRandomSongCandidateKey), ['song-a:MASTER'])
assert.equal(model.validationMessage(), messages.invalidWeightMessage)
dispose()
`)
})
