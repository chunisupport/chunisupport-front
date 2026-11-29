import assert from 'node:assert/strict'
import test from 'node:test'
import type { Auth, OAuthCredential, UserCredential } from 'firebase/auth'
import { loadTestModule } from '../../test/setupTestEnvironment'
import type { GoogleAccountChangeDeps } from './changeGoogleAccount'

/**
 * テスト用の公開環境変数を設定して、Googleアカウント変更モジュールを遅延読み込みする。
 * @returns Googleアカウント変更モジュール。
 */
const loadModule = () => loadTestModule(() => import('./changeGoogleAccount.ts'))

const CREDENTIAL = { providerId: 'google.com' } as OAuthCredential

/**
 * 呼び出しを記録するテスト用の Firebase・API 処理を作る。
 * @param overrides - 上書きする処理。
 * @returns テスト用の処理と、呼び出し記録。
 */
const createDeps = (overrides: Partial<GoogleAccountChangeDeps> = {}) => {
  const calls: string[] = []
  const accountChangeAuth = {
    currentUser: { getIdToken: async () => 'new-account-token' },
  } as unknown as Auth
  const deps: GoogleAccountChangeDeps = {
    signInWithPopup: async () =>
      ({
        user: { uid: 'new-uid', email: 'new@example.com', getIdToken: async () => 'new-token' },
      }) as unknown as UserCredential,
    signInWithCredential: async () => {
      calls.push('signInWithCredential')
      return {} as UserCredential
    },
    // 変更先の一時 Auth 以外をサインアウトした場合は記録を分け、メインのセッション破棄を検出する。
    signOut: async (target) => {
      calls.push(target === accountChangeAuth ? 'signOut' : 'signOut:unexpected-auth')
    },
    credentialFromResult: () => CREDENTIAL,
    getAccountChangeAuth: () => accountChangeAuth,
    getCurrentUid: () => 'current-uid',
    reauthenticateAndGetToken: async () => 'reauth-token',
    changeFirebaseAccount: async (newAccountIdToken, reauthToken) => {
      calls.push(`changeFirebaseAccount:${newAccountIdToken}:${reauthToken}`)
    },
    fetchMe: async () => {
      throw Object.assign(new Error('not found'), { code: 'user_not_found' })
    },
    ...overrides,
  }
  return { deps, calls }
}

test('未登録のGoogleアカウントを選んだ場合は変更先として返すこと', async () => {
  // Given
  const { selectGoogleAccountChangeTarget } = await loadModule()
  const { deps, calls } = createDeps()

  // When
  const target = await selectGoogleAccountChangeTarget(deps)

  // Then
  assert.deepEqual(target, { email: 'new@example.com', credential: CREDENTIAL })
  assert.deepEqual(calls, [])
})

test('現在と同じアカウントを選んだ場合は拒否してサインアウトすること', async () => {
  // Given
  const { selectGoogleAccountChangeTarget } = await loadModule()
  const { deps, calls } = createDeps({ getCurrentUid: () => 'new-uid' })

  // When & Then
  await assert.rejects(selectGoogleAccountChangeTarget(deps), {
    code: 'firebase_account_unchanged',
  })
  assert.deepEqual(calls, ['signOut'])
})

test('登録済みのアカウントを選んだ場合は拒否してサインアウトすること', async () => {
  // Given
  const { selectGoogleAccountChangeTarget } = await loadModule()
  const { deps, calls } = createDeps({
    fetchMe: async () => ({}) as Awaited<ReturnType<GoogleAccountChangeDeps['fetchMe']>>,
  })

  // When & Then
  await assert.rejects(selectGoogleAccountChangeTarget(deps), {
    code: 'firebase_uid_already_linked',
  })
  assert.deepEqual(calls, ['signOut'])
})

test('差し替えに成功した場合はセッションを変更先へ切り替えて true を返すこと', async () => {
  // Given
  const { changeGoogleAccount } = await loadModule()
  const { deps, calls } = createDeps()

  // When
  const result = await changeGoogleAccount(
    { email: 'new@example.com', credential: CREDENTIAL },
    deps
  )

  // Then
  assert.equal(result, true)
  assert.deepEqual(calls, [
    'changeFirebaseAccount:new-account-token:reauth-token',
    'signOut',
    'signInWithCredential',
  ])
})

test('差し替え後にセッションの切り替えが失敗した場合は false を返すこと', async () => {
  // Given
  const { changeGoogleAccount } = await loadModule()
  const { deps, calls } = createDeps({
    signInWithCredential: async () => {
      throw new Error('auth/network-request-failed')
    },
  })

  // When
  const result = await changeGoogleAccount(
    { email: 'new@example.com', credential: CREDENTIAL },
    deps
  )

  // Then
  assert.equal(result, false)
  assert.deepEqual(calls, ['changeFirebaseAccount:new-account-token:reauth-token', 'signOut'])
})

test('APIでの差し替えが失敗した場合はセッションを切り替えずにエラーを返すこと', async () => {
  // Given
  const { changeGoogleAccount } = await loadModule()
  const { deps, calls } = createDeps({
    changeFirebaseAccount: async () => {
      throw Object.assign(new Error('linked'), { code: 'firebase_uid_already_linked' })
    },
  })

  // When & Then
  await assert.rejects(
    changeGoogleAccount({ email: 'new@example.com', credential: CREDENTIAL }, deps),
    { code: 'firebase_uid_already_linked' }
  )
  assert.deepEqual(calls, [])
})

test('変更先アカウントのサインイン状態がない場合は再認証を求めること', async () => {
  // Given: 変更先の一時 Auth にユーザーがいない
  const { changeGoogleAccount } = await loadModule()
  const { deps, calls } = createDeps({
    getAccountChangeAuth: () => ({ currentUser: null }) as unknown as Auth,
  })

  // When & Then
  await assert.rejects(
    changeGoogleAccount({ email: 'new@example.com', credential: CREDENTIAL }, deps),
    { code: 'recent_sign_in_required' }
  )
  assert.deepEqual(calls, [])
})
