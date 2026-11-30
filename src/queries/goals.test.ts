import assert from 'node:assert/strict'
import test from 'node:test'
import { appQueryClient } from '../lib/queryClient'
import { installFetchRecorder, loadTestModule } from '../test/setupTestEnvironment'

test('本人の目標一覧を画面間で共有し、更新後は再取得する', async (t) => {
  // Given: 目標一覧が取得済み。
  t.after(() => appQueryClient.clear())
  let goals = [{ id: 1 }]
  const requests = installFetchRecorder(() => Response.json({ goals }))
  const { fetchOwnGoalsQuery, invalidateOwnGoalsQuery, ownGoalsQueryOptions } = await loadTestModule(
    () => import('./goals.ts'),
    {
      authenticate: true,
    }
  )
  await fetchOwnGoalsQuery('alice')

  // When: ランダム選曲で同じ本人の目標を参照し、その後に目標を更新する。
  assert.deepEqual(await appQueryClient.fetchQuery(ownGoalsQueryOptions('alice')), { goals })
  assert.equal(requests.length, 1)
  assert.equal(appQueryClient.getQueryData(ownGoalsQueryOptions('bob').queryKey), undefined)
  goals = [{ id: 2 }]
  await invalidateOwnGoalsQuery('alice')

  // Then: 次回の取得で更新後の目標を取得する。
  assert.deepEqual(await fetchOwnGoalsQuery('alice'), { goals })
  assert.equal(requests.length, 2)
})
