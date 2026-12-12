import assert from 'node:assert/strict'
import test from 'node:test'
import { canSetDatasourceEnabled } from './adminBatchDatasource'

const datasource = (location: string | null, canDisable = true, locationInvalid = false) => ({
  type: 'mainframe' as const,
  enabled: true,
  can_disable: canDisable,
  location_kind: 'SHEET_ID' as const,
  location,
  location_invalid: locationInvalid,
  updated_at: '2026-12-07T00:00:00Z',
})

test('取得先未設定の停止可能データソースは無効化できる', () => {
  // Given
  const target = datasource(null)

  // When / Then
  assert.equal(canSetDatasourceEnabled(target, false), true)
  assert.equal(canSetDatasourceEnabled(target, true), false)
})

test('取得先が設定済みの停止可能データソースは有効・無効を切り替えられる', () => {
  // Given
  const target = datasource('sheet-id')

  // When / Then
  assert.equal(canSetDatasourceEnabled(target, false), true)
  assert.equal(canSetDatasourceEnabled(target, true), true)
})

test('不正な取得先は無効化できるが、有効化には修復が必要', () => {
  // Given
  const target = datasource(null, true, true)

  // When / Then
  assert.equal(canSetDatasourceEnabled(target, false), true)
  assert.equal(canSetDatasourceEnabled(target, true), false)
})

test('必須データソースは取得先に関係なく切り替えられない', () => {
  // Given
  const target = datasource('https://example.com/music.json', false)

  // When / Then
  assert.equal(canSetDatasourceEnabled(target, false), false)
  assert.equal(canSetDatasourceEnabled(target, true), false)
})
