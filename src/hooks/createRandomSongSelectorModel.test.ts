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
  RANDOM_SONG_LAMP_VALUES,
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

const setup = ({ loaded = true, ready = true, goals = [] } = {}) => createRoot((dispose) => {
  const [allSongs, setSongs] = createSignal(loaded ? songs : [])
  const [songsReady, setSongsReady] = createSignal(ready)
  const [allVersions, setVersions] = createSignal(loaded ? versions : undefined)
  const [recordData, setRecordData] = createSignal({ records, bestRecords: records })
  const [goalData, setGoalData] = createSignal({ goals, options: { difficulties: [], genres: [] } })
  const model = createRandomSongSelectorModel({
    songs: allSongs,
    songsReady,
    versions: allVersions,
    recordData,
    favoriteSongIds: () => new Set(['song-a']),
    goalData,
  })
  return { model, setSongs, setSongsReady, setVersions, setRecordData, setGoalData, dispose }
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
const { model, setGoalData, dispose } = setup({ goals: [goal] })
model.basic.setFavoriteOnly(true)
model.weights.handleDifficultyWeightChange('MASTER', '-1')
assert.deepEqual(model.filteredCandidates().map(createRandomSongCandidateKey), ['song-a:MASTER'])

// When: 保存済み目標を選択して抽選する。
model.goal.setSelectedGoalId(goal.id)
model.handleDraw()

// Then: 基本条件と倍率から独立して、目標を未達成の譜面だけが選ばれる。
assert.equal(model.validationMessage(), null)
assert.deepEqual(model.results.results().map(createRandomSongCandidateKey), ['song-b:MASTER'])

// 再取得に失敗しても目標IDを保ち、直前の抽選結果を上書きしない。
setGoalData(undefined)
assert.equal(model.goal.selectedGoalId(), goal.id)
assert.equal(model.goal.isGoalFilterActive(), true)
assert.equal(model.validationMessage(), messages.unavailableGoalMessage)
assert.deepEqual(model.filteredCandidates(), [])
model.handleDraw()
assert.deepEqual(model.results.results().map(createRandomSongCandidateKey), ['song-b:MASTER'])

// 再取得に成功すると、目標条件で候補が復帰する。
const options = { difficulties: [], genres: [] }
setGoalData({ goals: [goal], options })
assert.equal(model.validationMessage(), null)
assert.deepEqual(model.filteredCandidates().map(createRandomSongCandidateKey), ['song-b:MASTER'])

// 再取得した一覧に目標がなくても、明示的に解除するまで通常条件へ戻さない。
setGoalData({ goals: [], options })
assert.equal(model.validationMessage(), messages.unavailableGoalMessage)
assert.deepEqual(model.filteredCandidates(), [])
model.goal.setSelectedGoalId(null)
assert.deepEqual(model.filteredCandidates().map(createRandomSongCandidateKey), ['song-a:MASTER'])
assert.equal(model.validationMessage(), messages.invalidWeightMessage)
dispose()
`)
})

test('レコードを取得できない間は設定済みのレコード条件による抽選を停止する', async () => {
  await runModelTest(`
// Given: プレイ済みに絞って選曲している。
const { model, setRecordData, dispose } = setup()
model.basic.setCount('1')
model.weights.handleDifficultyWeightChange('MASTER', '2')
model.results.setShowRecord(false)
model.record.setPlayStatus('played')
const candidates = () => model.filteredCandidates().map(createRandomSongCandidateKey)
assert.deepEqual(candidates(), ['song-a:MASTER'])
model.handleDraw()

// When: 再取得に失敗してレコードを利用できなくなる。
setRecordData(undefined)
model.handleDraw()

// Then: 条件を維持し、結果を上書きせず、抽選できない理由を表示する。
assert.equal(model.record.playStatus(), 'played')
assert.equal(model.validationMessage(), messages.unavailableRecordMessage)
assert.deepEqual(candidates(), [])
assert.deepEqual(model.results.results().map(createRandomSongCandidateKey), ['song-a:MASTER'])

// 再取得成功後は同じ条件の候補に戻る。
setRecordData({ records, bestRecords: records })
assert.equal(model.validationMessage(), null)
assert.deepEqual(candidates(), ['song-a:MASTER'])

// 利用不可のままレコード条件だけを解除すると、他の設定と直前の選曲結果が残る。
model.record.setBestFrame('only')
model.record.setMinScore('900000')
model.record.setMaxScore('1000000')
model.record.setSelectedLamps([])
setRecordData(undefined)
model.record.clearRecordFilters()
assert.equal(model.record.playStatus(), 'all')
assert.equal(model.record.bestFrame(), 'all')
assert.equal(model.record.minScore(), '')
assert.equal(model.record.maxScore(), '')
assert.deepEqual(model.record.selectedLamps(), RANDOM_SONG_LAMP_VALUES)
assert.equal(model.record.isRecordFilterActive(), false)
assert.equal(model.validationMessage(), null)
assert.deepEqual(candidates(), ['song-a:MASTER', 'song-b:MASTER'])
assert.equal(model.basic.count(), '1')
assert.equal(model.weights.difficultyWeights().MASTER, '2')
assert.deepEqual(model.results.results().map(createRandomSongCandidateKey), ['song-a:MASTER'])
assert.equal(stored.get(storageKey), '["song-a:MASTER"]')
setRecordData({ records, bestRecords: records })
assert.equal(model.results.shouldShowRecord(), false)
dispose()
`)
})

test('再検証前の楽曲一覧では選曲結果を復元・削除せず、再検証後の一覧で照合する', async () => {
  await runModelTest(`
// Given: 2曲の選曲結果が保存され、再検証前に先行表示した一覧には1曲しかない。
const savedResults = '["song-a:MASTER","song-b:MASTER"]'
const keys = () => model.results.results().map(createRandomSongCandidateKey)
stored.set(storageKey, savedResults)
const { model, setSongs, setSongsReady, dispose } = setup({ ready: false })
setSongs([songs[0]])

// When: 再検証が終わる前に選曲する。
model.handleDraw()

// Then: 結果を復元・抽選せず、保存済みの結果も残す。
assert.deepEqual(keys(), [])
assert.equal(stored.get(storageKey), savedResults)

// 再検証後の一覧で、保存済みの結果を復元する。
setSongs(songs)
setSongsReady(true)
assert.deepEqual(keys(), ['song-a:MASTER', 'song-b:MASTER'])

// 再取得中に古いキャッシュを先行表示しても、結果と保存内容を変えない。
setSongsReady(false)
setSongs([songs[0]])
assert.deepEqual(keys(), ['song-a:MASTER', 'song-b:MASTER'])
assert.equal(stored.get(storageKey), savedResults)

// 再検証後の一覧から削除された譜面だけを結果から除く。
setSongsReady(true)
assert.deepEqual(keys(), ['song-a:MASTER'])
assert.equal(stored.get(storageKey), '["song-a:MASTER"]')
dispose()

// 復元前にクリアした場合は、再検証後も保存済みの結果を復元しない。
stored.set(storageKey, savedResults)
const cleared = setup({ ready: false })
cleared.model.handleReset()
cleared.setSongsReady(true)
assert.deepEqual(cleared.model.results.results(), [])
assert.equal(stored.has(storageKey), false)
cleared.dispose()
`)
})

test('空欄や空白のみの倍率は無効値として扱い、明示的な0倍や無効化中の空欄は許容する', async () => {
  await runModelTest(`
// Given: 既定のランダム選曲モデル。
const { model, dispose } = setup()
model.basic.setCount('1')

// When: 難易度倍率を空欄・空白のみにする。
for (const invalidValue of ['', '   ']) {
  model.weights.handleDifficultyWeightChange('MASTER', invalidValue)
  model.handleDraw()

  // Then: 無効値エラーとなり出現割合は「-」、抽選されない。
  assert.equal(model.validationMessage(), messages.invalidWeightMessage)
  assert.equal(model.weights.difficultyWeightPercentLabel('MASTER'), '-')
  assert.deepEqual(model.results.results(), [])
}

// When: 難易度倍率を戻し、有効な定数倍率を空欄・空白のみにする。
model.weights.handleDifficultyWeightChange('MASTER', '1')
for (const invalidValue of ['', '   ']) {
  model.weights.handleConstWeightChange('13.7', invalidValue)
  model.handleDraw()

  // Then: 無効値エラーとなり出現割合は「-」、抽選されない。
  assert.equal(model.validationMessage(), messages.invalidWeightMessage)
  assert.equal(model.weights.constWeightPercentLabel('13.7'), '-')
  assert.deepEqual(model.results.results(), [])
}

// When: 同じ定数のチェックを外して抽選対象外にする。
model.weights.handleConstWeightChange('13.7', '')
model.weights.handleConstWeightEnabledChange('13.7', false)

// Then: 無効化中は空欄のままでもエラーにならない。
assert.equal(model.validationMessage(), null)

// When: 有効へ戻し、レベル一括入力を空欄にする。
model.weights.handleConstWeightEnabledChange('13.7', true)
const levelOption = model.weights.completeLevelWeightOptions().find((option) => option.levelLabel === '13+')
assert.ok(levelOption)
model.weights.handleLevelWeightChange(levelOption, '')

// Then: 混在扱いにはならず、エラーと「-」表示になる。
assert.equal(model.weights.isLevelWeightMixed(levelOption), false)
assert.equal(model.validationMessage(), messages.invalidWeightMessage)
assert.equal(model.weights.levelWeightPercentLabel(levelOption), '-')

// When: 明示的な0を入力して抽選する。
model.weights.handleConstWeightChange('13.7', '0')
model.handleDraw()

// Then: エラーにならず割合は「0%」、対象外としてもう片方の譜面が抽選される。
assert.equal(model.validationMessage(), null)
assert.equal(model.weights.constWeightPercentLabel('13.7'), '0%')
assert.deepEqual(model.results.results().map(createRandomSongCandidateKey), ['song-b:MASTER'])
dispose()
`)
})
