import { reauthenticateWithPopup, type User } from 'firebase/auth'
import { auth, createAuthProvider } from '../lib/firebase'
import { findLinkedAuthAccount, resolveReauthProviderKind } from '../usecases/auth/authProviders'
import { syncXAccountFromResult } from '../usecases/auth/syncXAccount'

/** 再認証が呼び出す Firebase の処理。単体テストで差し替える */
export type ReauthenticateDeps = {
  /** ログイン中の Firebase ユーザー */
  getCurrentUser: () => User | null
  createAuthProvider: typeof createAuthProvider
  reauthenticateWithPopup: typeof reauthenticateWithPopup
  syncXAccountFromResult: typeof syncXAccountFromResult
}

/** 本番で使う Firebase の処理 */
const defaultDeps: ReauthenticateDeps = {
  getCurrentUser: () => auth.currentUser,
  createAuthProvider,
  reauthenticateWithPopup,
  syncXAccountFromResult,
}

/**
 * ログイン中のアカウントで再認証し、直後のIDトークンを取得する。
 * 連携済みの認証プロバイダで再認証し、別アカウントを選ぶと Firebase が
 * `auth/user-mismatch` で拒否する。Google ではログイン中のメールアドレスを事前選択させる。
 * X で再認証した場合は、X のトークンを得られる機会なので @ID の取得し直しを裏で行う。
 *
 * @param options - 再認証の挙動を調整するオプション。
 * @param options.skipXAccountSync - 退会のように直後にアカウントが消える操作で、@ID の取得し直しを省く場合は true。
 * @param deps - Firebase の処理。テスト以外では省略する。
 * @returns 再認証直後のIDトークン。
 */
export const reauthenticateAndGetToken = async (
  options: { skipXAccountSync?: boolean } = {},
  deps: ReauthenticateDeps = defaultDeps
): Promise<string> => {
  const user = deps.getCurrentUser()
  if (!user) {
    throw new Error('ログインしていません。再度ログインしてください。')
  }

  // X で登録して Google を後から連携した場合、ユーザー全体のメールは Google のものとは限らない。
  const provider = deps.createAuthProvider(resolveReauthProviderKind(user.providerData), {
    loginHint: findLinkedAuthAccount(user.providerData, 'google')?.email ?? undefined,
  })
  const result = await deps.reauthenticateWithPopup(user, provider)
  const token = await result.user.getIdToken(true)
  if (!options.skipXAccountSync) void deps.syncXAccountFromResult(result)
  return token
}
