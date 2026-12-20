import {
  GoogleAuthProvider,
  type OAuthCredential,
  signInWithCredential,
  signInWithPopup,
  signOut,
} from 'firebase/auth'

import { reauthenticateAndGetToken } from '../../api/reauthenticate'
import { changeFirebaseAccount } from '../../api/settings'
import { fetchMe } from '../../api/users'
import { accountChangeGoogleProvider, auth, getAccountChangeAuth } from '../../lib/firebase'
import { errorMessages } from '../../types/api'
import { findLinkedAuthAccount, type LinkedAuthAccount } from './authProviders'
import { resolveRegistrationEligibility } from './registrationEligibility'

/** 変更先として選択されたGoogleアカウント */
export type GoogleAccountChangeTarget = {
  /** 確認表示用のメールアドレス */
  email: string
  /** 変更後にログイン中のセッションを切り替えるための認証情報 */
  credential: OAuthCredential | null
}

/** Googleアカウント変更が呼び出す Firebase・API の処理。単体テストで差し替える */
export type GoogleAccountChangeDeps = {
  signInWithPopup: typeof signInWithPopup
  signInWithCredential: typeof signInWithCredential
  signOut: typeof signOut
  credentialFromResult: typeof GoogleAuthProvider.credentialFromResult
  getAccountChangeAuth: typeof getAccountChangeAuth
  /** ログイン中のセッションの Firebase UID */
  getCurrentUid: () => string | undefined
  reauthenticateAndGetToken: () => Promise<string>
  changeFirebaseAccount: typeof changeFirebaseAccount
  fetchMe: typeof fetchMe
}

/** 本番で使う Firebase・API の処理 */
const defaultDeps: GoogleAccountChangeDeps = {
  signInWithPopup,
  signInWithCredential,
  signOut,
  credentialFromResult: (result) => GoogleAuthProvider.credentialFromResult(result),
  getAccountChangeAuth,
  getCurrentUid: () => auth.currentUser?.uid,
  reauthenticateAndGetToken: () => reauthenticateAndGetToken(),
  changeFirebaseAccount,
  fetchMe,
}

/**
 * ログイン中のアカウントがGoogleアカウント変更を利用できるかを判定する。
 * 再認証をGoogleで行うため、Googleを連携していないアカウントでは利用できない。
 *
 * @param accounts - ログイン中ユーザーに連携された認証プロバイダのアカウント。
 * @returns Googleを連携している場合は true。
 */
export const canChangeGoogleAccount = (accounts: readonly LinkedAuthAccount[]): boolean =>
  findLinkedAuthAccount(accounts, 'google') !== undefined

/**
 * ログイン中のユーザーに連携されたGoogleアカウントのメールアドレスを取得する。
 * X で登録して Google を後から連携した場合、ユーザー全体のメールは Google のものとは限らない。
 *
 * @returns Googleアカウントのメールアドレス。取得できない場合は空文字。
 */
export const getCurrentGoogleEmail = (): string =>
  findLinkedAuthAccount(auth.currentUser?.providerData ?? [], 'google')?.email ?? ''

/**
 * エラーコード付きのエラーを作成する。
 *
 * @param code - 画面側で判定に使うエラーコード。
 * @returns エラーコードに対応する文言を持つエラー。
 */
const createCodedError = (code: 'firebase_account_unchanged' | 'firebase_uid_already_linked') =>
  Object.assign(new Error(errorMessages[code]), { code })

/**
 * ログイン中のセッションを維持したまま、変更先のGoogleアカウントを選択してサインインする。
 * 変更できないアカウントは本人確認へ進む前に弾き、選択をなかったことにする。
 *
 * @param deps - Firebase・API の処理。テスト以外では省略する。
 * @returns 選択された変更先アカウント。
 * @throws 現在と同じアカウントが選ばれた場合は `firebase_account_unchanged`、
 *   すでにユーザー登録済みのアカウントが選ばれた場合は `firebase_uid_already_linked` コードのエラー。
 */
export const selectGoogleAccountChangeTarget = async (
  deps: GoogleAccountChangeDeps = defaultDeps
): Promise<GoogleAccountChangeTarget> => {
  const accountChangeAuth = deps.getAccountChangeAuth()
  const result = await deps.signInWithPopup(accountChangeAuth, accountChangeGoogleProvider)
  try {
    if (result.user.uid === deps.getCurrentUid()) {
      throw createCodedError('firebase_account_unchanged')
    }
    // 変更先のトークンで照会し、ログイン中のセッションには影響させない。
    const eligibility = await resolveRegistrationEligibility(async () =>
      deps.fetchMe({ redirectOnUnauthorized: false, idToken: await result.user.getIdToken() })
    )
    if (eligibility === 'registered') {
      throw createCodedError('firebase_uid_already_linked')
    }
  } catch (error) {
    // サインアウトに失敗しても、画面にはアカウントを弾いた理由を伝える。
    await deps.signOut(accountChangeAuth).catch(() => undefined)
    throw error
  }

  return {
    email: result.user.email ?? '',
    credential: deps.credentialFromResult(result),
  }
}

/**
 * 選択済みの変更先アカウントの選択を取り消す。
 *
 * @returns サインアウト完了後に解決されるPromise。
 */
export const cancelGoogleAccountChange = (): Promise<void> => signOut(getAccountChangeAuth())

/**
 * 現在のアカウントで再認証し、ログインに使うGoogleアカウントを変更先へ差し替える。
 * 変更後は旧アカウントが削除されるため、ログイン中のセッションを変更先アカウントへ切り替える。
 *
 * @param target - 選択済みの変更先アカウント。
 * @param deps - Firebase・API の処理。テスト以外では省略する。
 * @returns ログイン中のセッションを変更先へ切り替えられた場合は true。
 */
export const changeGoogleAccount = async (
  target: GoogleAccountChangeTarget,
  deps: GoogleAccountChangeDeps = defaultDeps
): Promise<boolean> => {
  const accountChangeAuth = deps.getAccountChangeAuth()
  const newAccount = accountChangeAuth.currentUser
  if (!newAccount) {
    throw Object.assign(new Error(errorMessages.recent_sign_in_required), {
      code: 'recent_sign_in_required',
    })
  }

  // クリック直後にポップアップを開かないとブロックされるため、ほかの await より先に再認証する。
  const reauthToken = await deps.reauthenticateAndGetToken()
  const newAccountIdToken = await newAccount.getIdToken()
  await deps.changeFirebaseAccount(newAccountIdToken, reauthToken)
  // 差し替えは完了しているため、変更先のサインイン状態の破棄に失敗しても成功として扱う。
  await deps.signOut(accountChangeAuth).catch(() => undefined)

  if (!target.credential) return false
  try {
    await deps.signInWithCredential(auth, target.credential)
    return true
  } catch {
    return false
  }
}
