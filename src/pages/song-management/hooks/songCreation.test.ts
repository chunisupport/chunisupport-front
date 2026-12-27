import test from 'node:test'
import { runSolidBrowserScript } from '../../../test/runSolidBrowserScript'
import { setupTestEnvironment } from '../../../test/setupTestEnvironment'

for (const kind of ['Standard', 'Worldsend']) {
  test(`${kind}楽曲の追加は送信中の連打で二重送信せず、失敗後に再試行できること`, async () => {
    setupTestEnvironment()
    await runSolidBrowserScript(`
      import assert from 'node:assert/strict'
      import { registerHooks } from 'node:module'
      import { createQueryRoot } from './src/test/createQueryRoot.ts'

      // UIのトーストだけを置き換え、送信から応答処理までは実際のhookを通す。
      registerHooks({
        resolve(specifier, context, nextResolve) {
          if (specifier.endsWith('/common/AppToast')) {
            return {
              url: 'data:text/javascript,export const showErrorToast = () => {}; export const showSuccessToast = () => {};',
              shortCircuit: true,
            }
          }
          return nextResolve(specifier, context)
        },
      })
      const { create${kind}SongManagement } =
        await import('./src/pages/song-management/hooks/create${kind}SongManagement.ts')

      // Given: 追加フォームの入力が有効で、初回送信への応答が保留される。
      const firstPost = Promise.withResolvers()
      const postStarted = Promise.withResolvers()
      let postCount = 0
      globalThis.fetch = async (_input, init) => {
        if (init?.method !== 'POST') return Response.json({ songs: [] })
        postCount++
        postStarted.resolve()
        if (postCount === 1) return firstPost.promise
        return new Response(null, { status: 204 })
      }
      const management = createQueryRoot(() => create${kind}SongManagement(
        () => ({ genres: [{ id: 1, name: 'ORIGINAL' }], difficulties: [] }),
        () => []
      ))
      management.updateCreateDraftField('official_idx', '1234')
      management.updateCreateDraftField('title', '新曲')
      management.updateCreateDraftField('artist', 'artist')
      management.updateCreateDraftField('genre_id', 1)

      // When: 追加処理中にもう一度追加を呼ぶ。
      const first = management.create()
      assert.equal(management.creating(), true)
      await postStarted.promise
      await management.create()

      // Then: POSTは1回だけ送信され、失敗後は再試行できる。
      assert.equal(postCount, 1)
      firstPost.resolve(Response.json({}, { status: 500 }))
      await first
      assert.equal(management.creating(), false)
      await management.create()
      assert.equal(postCount, 2)
      assert.equal(management.creating(), false)
    `)
  })

  test(`${kind}楽曲の追加後に管理一覧の再取得が失敗しても公開一覧を更新すること`, async () => {
    setupTestEnvironment()
    await runSolidBrowserScript(`
      import assert from 'node:assert/strict'
      import { registerHooks } from 'node:module'
      import { createQueryRoot } from './src/test/createQueryRoot.ts'

      // UIのトーストだけを記録用に置き換え、公開一覧の更新までは実際のhookとstoreを通す。
      globalThis.toasts = { error: [], success: [] }
      registerHooks({
        resolve(specifier, context, nextResolve) {
          if (specifier.endsWith('/common/AppToast')) {
            return {
              url: 'data:text/javascript,export const showErrorToast = (m) => toasts.error.push(m); export const showSuccessToast = (m) => toasts.success.push(m);',
              shortCircuit: true,
            }
          }
          return nextResolve(specifier, context)
        },
      })
      const { create${kind}SongManagement } =
        await import('./src/pages/song-management/hooks/create${kind}SongManagement.ts')
      const { useSongsData } = await import('./src/stores/songsData.ts')
      const waitUntil = async (predicate) => {
        const deadline = performance.now() + 5000
        while (!predicate()) {
          if (performance.now() > deadline) assert.fail('公開一覧の状態が確定しない')
          await new Promise((resolve) => setTimeout(resolve, 0))
        }
      }

      // Given: 公開一覧を取得済みで、追加は成功するが以降の管理一覧の取得は失敗する。
      const publicPath = ${JSON.stringify(kind === 'Standard' ? '/internal/songs' : '/internal/worldsend-songs')}
      let created = false
      let managedFailures = 0
      globalThis.fetch = async (input, init) => {
        const url = String(input)
        if (init?.method === 'POST') {
          created = true
          return new Response(null, { status: 204 })
        }
        if (url.endsWith('/updated-at')) {
          return Response.json({ updated_at: null, revision: created ? 2 : 1 })
        }
        if (url.endsWith(publicPath)) {
          return Response.json({ songs: created ? [{ title: '新曲' }] : [] })
        }
        if (created) {
          managedFailures++
          return Response.json({}, { status: 500 })
        }
        return Response.json({ songs: [] })
      }
      const store = useSongsData()
      store.${kind === 'Standard' ? 'ensureSongsLoaded' : 'ensureWorldsendSongsLoaded'}()
      const publicSongs = store.${kind === 'Standard' ? 'songsResponse' : 'worldsendSongsResponse'}
      await waitUntil(() => publicSongs.state === 'ready')
      assert.deepEqual(publicSongs().songs, [])
      const management = createQueryRoot(() => create${kind}SongManagement(
        () => ({ genres: [{ id: 1, name: 'ORIGINAL' }], difficulties: [] }),
        () => []
      ))
      management.updateCreateDraftField('official_idx', '1234')
      management.updateCreateDraftField('title', '新曲')
      management.updateCreateDraftField('artist', 'artist')
      management.updateCreateDraftField('genre_id', 1)

      // When: 楽曲を追加する。
      await management.create()

      // Then: 管理一覧の取得失敗を通知しつつ、公開一覧には追加した楽曲を反映する。
      assert.equal(created, true)
      assert.ok(managedFailures > 0)
      assert.equal(toasts.success.length, 1)
      assert.equal(toasts.error.length, 1)
      await waitUntil(() => publicSongs().songs.length === 1)
      assert.deepEqual(publicSongs().songs, [{ title: '新曲' }])
    `)
  })
}
