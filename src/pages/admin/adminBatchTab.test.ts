import assert from 'node:assert/strict'
import test from 'node:test'
import { ADMIN_BATCH_PATH } from '../../constants/routes'
import { buildAdminBatchTabPath, resolveAdminBatchTab } from './adminBatchTab'

test('楽曲バッチタブはセグメントなし、他のタブはセグメント付きのパスになること', () => {
  // Given
  const tabs = ['song', 'chartStats', 'playerData'] as const

  // When
  const paths = tabs.map((tab) => buildAdminBatchTabPath(tab))

  // Then
  assert.deepEqual(paths, [
    ADMIN_BATCH_PATH,
    `${ADMIN_BATCH_PATH}/chart-stats`,
    `${ADMIN_BATCH_PATH}/player-data`,
  ])
})

test('生成したパスのセグメントから元のタブを復元できること', () => {
  // Given
  const segments = [undefined, 'chart-stats', 'player-data']

  // When
  const tabs = segments.map((segment) => resolveAdminBatchTab(segment))

  // Then
  assert.deepEqual(tabs, ['song', 'chartStats', 'playerData'])
})
