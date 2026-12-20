import assert from 'node:assert/strict'
import test from 'node:test'
import type { AuthProvider, User, UserCredential } from 'firebase/auth'
import { loadTestModule } from '../test/setupTestEnvironment'
import type { ReauthenticateDeps } from './reauthenticate'

/**
 * テスト用の公開環境変数を設定して、再認証モジュールを遅延読み込みする。
 * @returns 再認証モジュール。
 */
const loadModule = () => loadTestModule(() => import('./reauthenticate.ts'))

/**
 * 呼び出しを記録するテスト用の Firebase 処理を作る。
 * @param user - ログイン中のユーザー。
 * @returns テスト用の処理と、呼び出し記録。
 */
const createDeps = (user: User | null) => {
  const calls: string[] = []
  const deps: ReauthenticateDeps = {
    getCurrentUser: () => user,
    createAuthProvider: (kind, options) => {
      calls.push(`provider:${kind}:${options?.loginHint ?? ''}`)
      return {} as AuthProvider
    },
    reauthenticateWithPopup: async () =>
      ({
        user: {
          getIdToken: async (forceRefresh?: boolean) => {
            calls.push(`getIdToken:${forceRefresh}`)
            return 'fresh-token'
          },
        },
      }) as unknown as UserCredential,
    syncXAccountFromResult: async () => {
      calls.push('syncX')
    },
  }
  return { deps, calls }
}

const GOOGLE_USER = {
  providerData: [{ providerId: 'google.com', email: 'me@example.com' }],
} as unknown as User

test('Googleで再認証し、強制更新したIDトークンを返すこと', async () => {
  // Given
  const { reauthenticateAndGetToken } = await loadModule()
  const { deps, calls } = createDeps(GOOGLE_USER)

  // When
  const token = await reauthenticateAndGetToken({}, deps)

  // Then
  assert.equal(token, 'fresh-token')
  assert.deepEqual(calls, ['provider:google:me@example.com', 'getIdToken:true', 'syncX'])
})

test('skipXAccountSync を指定した場合は @ID の取得し直しを行わないこと', async () => {
  // Given
  const { reauthenticateAndGetToken } = await loadModule()
  const { deps, calls } = createDeps(GOOGLE_USER)

  // When
  await reauthenticateAndGetToken({ skipXAccountSync: true }, deps)

  // Then
  assert.equal(calls.includes('syncX'), false)
})

test('ログインしていない場合はエラーを返すこと', async () => {
  // Given
  const { reauthenticateAndGetToken } = await loadModule()
  const { deps } = createDeps(null)

  // When & Then
  await assert.rejects(reauthenticateAndGetToken({}, deps), /ログインしていません/)
})
