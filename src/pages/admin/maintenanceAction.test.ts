import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildMaintenanceUpdateRequest,
  isMaintenanceCommentUnchanged,
  isMaintenanceScheduleCancellable,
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

test('即時開始では開始日時を送らないこと', () => {
  // Given
  const scheduledStartAt = '2026-07-27T03:00:00+09:00'

  // When
  const result = buildMaintenanceUpdateRequest('start', 'データ更新中です', scheduledStartAt)

  // Then
  assert.deepEqual(result, { enabled: true, comment: 'データ更新中です' })
})

test('予約の取り消しは終了と同じく空コメントと無効状態を送ること', () => {
  // When
  const result = buildMaintenanceUpdateRequest('cancelSchedule', 'このコメントは送信しない')

  // Then
  assert.deepEqual(result, { enabled: false, comment: '' })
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

test('開始前の予約は取り消せること', () => {
  // Given: 2026-07-27 03:00 JST開始の予約と、その1分前
  const state = {
    kind: 'operational',
    updatedAt: '2026-07-26T12:00:00+09:00',
    scheduledMaintenance: { startAt: '2026-07-27T03:00:00+09:00', comment: '更新予定' },
    checkedAt: 0,
  } as const
  const now = Date.parse('2026-07-26T17:59:00Z')

  // When & Then
  assert.equal(isMaintenanceScheduleCancellable(state, now), true)
})

test('予約日時を過ぎた予約は取り消せないこと', () => {
  // Given: APIの再確認がまだ通常稼働を返す、予約日時ちょうど
  const state = {
    kind: 'operational',
    updatedAt: '2026-07-26T12:00:00+09:00',
    scheduledMaintenance: { startAt: '2026-07-27T03:00:00+09:00', comment: '更新予定' },
    checkedAt: 0,
  } as const
  const now = Date.parse('2026-07-26T18:00:00Z')

  // When & Then
  assert.equal(isMaintenanceScheduleCancellable(state, now), false)
})

for (const [label, state] of [
  [
    'メンテナンス中',
    {
      kind: 'maintenance',
      comment: '更新中',
      updatedAt: '2026-07-27T03:00:00+09:00',
      retryAfterSeconds: 60,
      checkedAt: 0,
    },
  ],
  [
    '予約なしの通常稼働',
    {
      kind: 'operational',
      updatedAt: '2026-07-26T12:00:00+09:00',
      scheduledMaintenance: null,
      checkedAt: 0,
    },
  ],
] as const) {
  test(`${label}では予約を取り消せないこと`, () => {
    // Given
    const now = Date.parse('2026-07-26T17:00:00Z')

    // When & Then: 取り消し要求（終了と同じ）を送らない
    assert.equal(isMaintenanceScheduleCancellable(state, now), false)
  })
}
