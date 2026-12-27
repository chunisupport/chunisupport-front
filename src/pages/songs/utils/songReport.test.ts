import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildSongReportRequest,
  canReportUnregisteredValue,
  canSubmitSongReport,
  getSongReportCharts,
  getSongReportCurrentValue,
  type SongReportChartTarget,
} from './songReport.ts'

const masterChart: SongReportChartTarget = {
  difficulty: 'MASTER',
  notes: 2017,
  notesDesigner: ' 譜面作者 ',
}

test('楽曲名・ノーツ数・譜面製作者の現在の登録値を返すこと', () => {
  // Given / When / Then
  assert.equal(getSongReportCurrentValue('title', '楽曲名', undefined), '楽曲名')
  assert.equal(getSongReportCurrentValue('notes', '楽曲名', masterChart), '2017')
  assert.equal(getSongReportCurrentValue('notes_designer', '楽曲名', masterChart), '譜面作者')
})

test('ノーツ数0と空の譜面製作者は未登録としてnullを返すこと', () => {
  // Given
  const chart: SongReportChartTarget = { difficulty: 'EXPERT', notes: 0, notesDesigner: ' ' }

  // When / Then
  assert.equal(getSongReportCurrentValue('notes', '楽曲名', chart), null)
  assert.equal(getSongReportCurrentValue('notes_designer', '楽曲名', chart), null)
})

test('通常譜面の項目だけ難易度を付け、提案値の前後の空白を除くこと', () => {
  // Given
  const worldsendChart: SongReportChartTarget = {
    difficulty: 'WORLDSEND',
    notes: null,
    notesDesigner: null,
  }

  // When / Then
  assert.deepEqual(buildSongReportRequest('notes', masterChart, ' 2018 '), {
    field: 'notes',
    value: '2018',
    difficulty: 'MASTER',
  })
  assert.deepEqual(buildSongReportRequest('title', masterChart, '新しい楽曲名'), {
    field: 'title',
    value: '新しい楽曲名',
  })
  assert.deepEqual(buildSongReportRequest('notes', worldsendChart, '3028'), {
    field: 'notes',
    value: '3028',
  })
})

test('提案値が空または現在値と同じ場合は送信不可と判定すること', () => {
  // Given / When / Then
  assert.equal(canSubmitSongReport('', '2017'), false)
  assert.equal(canSubmitSongReport('   ', null), false)
  assert.equal(canSubmitSongReport('2017', '2017'), false)
  assert.equal(canSubmitSongReport(' 2017 ', '2017'), false)
  assert.equal(canSubmitSongReport('2018', '2017'), true)
  assert.equal(canSubmitSongReport('2018', null), true)
})

test('譜面製作者の報告ではBASIC・ADVANCEDを選べないこと', () => {
  // Given
  const charts: SongReportChartTarget[] = (['BASIC', 'ADVANCED', 'EXPERT', 'MASTER'] as const).map(
    (difficulty) => ({ difficulty, notes: null, notesDesigner: null })
  )

  // When
  const designerCharts = getSongReportCharts('notes_designer', charts)
  const notesCharts = getSongReportCharts('notes', charts)

  // Then
  assert.deepEqual(
    designerCharts.map((chart) => chart.difficulty),
    ['EXPERT', 'MASTER']
  )
  assert.equal(notesCharts.length, 4)
})

test('未登録で報告できる譜面の項目だけを報告対象と判定すること', () => {
  // Given
  const emptyChart = (difficulty: SongReportChartTarget['difficulty']): SongReportChartTarget => ({
    difficulty,
    notes: null,
    notesDesigner: null,
  })

  // When / Then
  assert.equal(canReportUnregisteredValue('notes', emptyChart('BASIC')), true)
  assert.equal(canReportUnregisteredValue('notes_designer', emptyChart('BASIC')), false)
  assert.equal(canReportUnregisteredValue('notes_designer', emptyChart('EXPERT')), true)
  assert.equal(canReportUnregisteredValue('notes_designer', emptyChart('WORLDSEND')), true)
  assert.equal(canReportUnregisteredValue('notes', masterChart), false)
  assert.equal(canReportUnregisteredValue('notes_designer', masterChart), false)
  assert.equal(canReportUnregisteredValue('notes', undefined), false)
})
