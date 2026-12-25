import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { QueryObserver } from '@tanstack/solid-query'
import { appQueryClient } from '../../../lib/queryClient'
import { installFetchRecorder, loadTestModule } from '../../../test/setupTestEnvironment'

beforeEach(() => appQueryClient.clear())
afterEach(() => appQueryClient.clear())

type LockedSong = { id: string; title: string; is_ultima: boolean }

/**
 * テスト用環境を準備してから、保存処理と未解禁楽曲queryを読み込む。
 * @returns 保存処理と未解禁楽曲queryのモジュール。
 */
const loadModules = () =>
  loadTestModule(
    async () => ({
      ...(await import('./saveSongLockedSetting.ts')),
      ...(await import('../../../queries/users.ts')),
    }),
    { authenticate: true }
  )

for (const { label, isUltima } of [
  { label: '通常', isUltima: false },
  { label: 'ULTIMA', isUltima: true },
]) {
  test(`${label}の未解禁設定の追加・解除を、レコードと関連画面が共有する一覧へ反映する`, async (t) => {
    // Given: 保存内容を一覧へ反映するAPIと、レコード・関連画面が購読中の未解禁楽曲一覧。
    let items: LockedSong[] = []
    let listFetches = 0
    installFetchRecorder((input, init) => {
      if (String(input).endsWith('/internal/users/alice/locked-songs')) {
        listFetches += 1
        return Response.json({ items })
      }
      if (init?.method === 'DELETE') {
        const url = new URL(String(input))
        assert.ok(url.pathname.endsWith('/song-1'))
        assert.equal(url.searchParams.get('is_ultima'), String(isUltima))
        items = []
      } else {
        const request = JSON.parse(String(init?.body))
        assert.deepEqual(request, { id: 'song-1', is_ultima: isUltima })
        items = [{ ...request, title: 'Song' }]
      }
      return new Response(null, { status: 204 })
    })
    const { saveSongLockedSetting, userLockedSongsQueryOptions, userQueryKeys } =
      await loadModules()
    const options = userLockedSongsQueryOptions('alice', 'alice')
    const records = new QueryObserver(appQueryClient, options)
    const relatedView = new QueryObserver(appQueryClient, options)
    t.after(records.subscribe(() => undefined))
    t.after(relatedView.subscribe(() => undefined))
    await appQueryClient.query(options)
    const settingKey = userQueryKeys.songLockedSetting('alice', 'song-1')
    appQueryClient.setQueryData(settingKey, 'setting')
    const source = { username: 'alice', songId: 'song-1' }
    const unlocked = { normal: false, ultima: false }
    const locked = { normal: !isUltima, ultima: isUltima }

    // When: 楽曲詳細から未解禁設定を追加する。
    await saveSongLockedSetting(unlocked, locked, source)

    // Then: 両方の画面へ追加後の一覧が届き、詳細ボタン自身の設定は再取得の対象にしない。
    const added = { items: [{ id: 'song-1', is_ultima: isUltima, title: 'Song' }] }
    assert.deepEqual(records.getCurrentResult().data, added)
    assert.deepEqual(relatedView.getCurrentResult().data, added)
    assert.equal(listFetches, 2)
    assert.equal(appQueryClient.getQueryState(settingKey)?.isInvalidated, false)

    // When: 未解禁設定を解除する。
    await saveSongLockedSetting(locked, unlocked, source)

    // Then: 両方の画面へ解除後の一覧が届く。
    assert.deepEqual(records.getCurrentResult().data, { items: [] })
    assert.deepEqual(relatedView.getCurrentResult().data, { items: [] })
    assert.equal(listFetches, 3)
  })
}

test('保存前に始まった未解禁楽曲一覧の応答を保存後の画面へ反映しない', async (t) => {
  // Given: 保存前の一覧の応答が保留中になっている。
  let items: LockedSong[] = []
  let listFetches = 0
  let releaseFirst: () => void = () => undefined
  installFetchRecorder(async (input, init) => {
    if (String(input).endsWith('/internal/users/alice/locked-songs')) {
      const body = { items }
      listFetches += 1
      if (listFetches === 1) await new Promise<void>((resolve) => (releaseFirst = resolve))
      return Response.json(body)
    }
    items = [{ ...JSON.parse(String(init?.body)), title: 'Song' }]
    return new Response(null, { status: 204 })
  })
  const { saveSongLockedSetting, userLockedSongsQueryOptions } = await loadModules()
  const records = new QueryObserver(appQueryClient, userLockedSongsQueryOptions('alice', 'alice'))
  t.after(records.subscribe(() => undefined))
  while (listFetches === 0) await new Promise((resolve) => setImmediate(resolve))

  // When: 未解禁設定を保存した後に、保存前の応答が届く。
  await saveSongLockedSetting(
    { normal: false, ultima: false },
    { normal: true, ultima: false },
    { username: 'alice', songId: 'song-1' }
  )
  releaseFirst()
  await new Promise((resolve) => setImmediate(resolve))

  // Then: 保存後に取得した一覧を維持する。
  assert.equal(listFetches, 2)
  assert.deepEqual(
    records.getCurrentResult().data?.items.map((item) => item.id),
    ['song-1']
  )
})
