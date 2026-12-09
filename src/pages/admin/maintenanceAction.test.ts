import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildMaintenanceUpdateRequest,
  isMaintenanceCommentUnchanged,
  isMaintenanceScheduleUnchanged,
  validateMaintenanceScheduledStartAt,
} from './maintenanceAction'

test('開始時は正規化したコメントと有効状態を送ること', () => {
  // Given
  const comment = ' \r\nデータ更新中です\rしばらくお待ちください　'

  // When
  const result = buildMaintenanceUpdateRequest('start', comment)

  // Then
  assert.deepEqual(result, {
    enabled: true,
    comment: 'データ更新中です\nしばらくお待ちください',
  })
})

test('運用中のコメント更新は有効状態を維持すること', () => {
  // Given
  const comment = '終了予定を更新しました'

  // When
  const result = buildMaintenanceUpdateRequest('update', comment)

  // Then
  assert.deepEqual(result, {
    enabled: true,
    comment,
  })
})

test('終了時は入力値にかかわらず空コメントと無効状態を送ること', () => {
  // Given
  const comment = 'このコメントは送信しない'

  // When
  const result = buildMaintenanceUpdateRequest('end', comment)

  // Then
  assert.deepEqual(result, {
    enabled: false,
    comment: '',
  })
})

test('改行と前後空白の差だけなら公開中コメントから未変更と判定すること', () => {
  // Given
  const draftComment = ' \r\nデータ更新中です\r\n'
  const currentComment = 'データ更新中です'

  // When
  const result = isMaintenanceCommentUnchanged(draftComment, currentComment)

  // Then
  assert.equal(result, true)
})

test('正規化後の本文が異なる場合は変更ありと判定すること', () => {
  // Given
  const draftComment = '終了予定を更新しました'
  const currentComment = 'データ更新中です'

  // When
  const result = isMaintenanceCommentUnchanged(draftComment, currentComment)

  // Then
  assert.equal(result, false)
})

test('開始予約は正規化したコメントと開始日時を送ること', () => {
  // Given
  const comment = ' データ更新を予定しています\r\n'
  const scheduledStartAt = '2026-07-27T03:00:00+09:00'

  // When
  const result = buildMaintenanceUpdateRequest('schedule', comment, scheduledStartAt)

  // Then
  assert.deepEqual(result, {
    enabled: true,
    comment: 'データ更新を予定しています',
    scheduled_start_at: scheduledStartAt,
  })
})

test('予約変更も正規化したコメントと開始日時を送ること', () => {
  // Given
  const comment = ' 終了予定を更新しました\r\n'
  const scheduledStartAt = '2026-07-27T04:00:00+09:00'

  // When
  const result = buildMaintenanceUpdateRequest('reschedule', comment, scheduledStartAt)

  // Then
  assert.deepEqual(result, {
    enabled: true,
    comment: '終了予定を更新しました',
    scheduled_start_at: scheduledStartAt,
  })
})

test('即時開始では開始日時を送らないこと', () => {
  // Given
  const scheduledStartAt = '2026-07-27T03:00:00+09:00'

  // When
  const result = buildMaintenanceUpdateRequest('start', 'データ更新中です', scheduledStartAt)

  // Then
  assert.deepEqual(result, { enabled: true, comment: 'データ更新中です' })
})

test('開始予約日時はJSTとして解釈し現在より後なら受け付けること', () => {
  // Given: 2026-07-27 02:59:00 JST
  const now = Date.parse('2026-07-26T17:59:00Z')

  // When
  const result = validateMaintenanceScheduledStartAt('2026-07-27T03:00', now)

  // Then
  assert.deepEqual(result, { value: '2026-07-27T03:00:00+09:00', error: null })
})

for (const [label, input, expected] of [
  ['現在と同じ日時', '2026-07-27T03:00', 'not_future'],
  ['過去の日時', '2026-07-27T02:00', 'not_future'],
  ['未入力', '', 'invalid'],
  ['形式不正', '2026/07/27 03:00', 'invalid'],
  ['存在しない日時', '2026-13-40T25:00', 'invalid'],
] as const) {
  test(`開始予約日時が${label}なら拒否すること`, () => {
    // Given: 2026-07-27 03:00:00 JST
    const now = Date.parse('2026-07-26T18:00:00Z')

    // When
    const result = validateMaintenanceScheduledStartAt(input, now)

    // Then
    assert.deepEqual(result, { value: null, error: expected })
  })
}

test('予約日時と正規化後コメントが一致していれば予約未変更と判定すること', () => {
  // Given
  const currentStartAt = '2026-07-27T03:00:00+09:00'
  const currentComment = 'データ更新を予定しています'

  // When
  const result = isMaintenanceScheduleUnchanged(
    '2026-07-27T03:00',
    ' \r\nデータ更新を予定しています\r\n',
    currentStartAt,
    currentComment
  )

  // Then
  assert.equal(result, true)
})

test('予約日時かコメントのどちらかが変わっていれば予約変更ありと判定すること', () => {
  // Given
  const currentStartAt = '2026-07-27T03:00:00+09:00'
  const currentComment = 'データ更新を予定しています'

  // When & Then
  assert.equal(
    isMaintenanceScheduleUnchanged(
      '2026-07-27T04:00',
      currentComment,
      currentStartAt,
      currentComment
    ),
    false
  )
  assert.equal(
    isMaintenanceScheduleUnchanged(
      '2026-07-27T03:00',
      'コメントを変更しました',
      currentStartAt,
      currentComment
    ),
    false
  )
})
