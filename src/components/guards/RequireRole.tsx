import { Navigate, useLocation } from '@solidjs/router'
import type { JSX } from 'solid-js'
import { createSignal, Match, onMount, Switch } from 'solid-js'
import { fetchMe } from '../../api/users'
import { authSession } from '../../stores/authSession'
import type { AccountType } from '../../types/api'
import { buildLoginRedirectPath } from '../../usecases/auth/redirectPath'
import { resolveAuthSession } from '../../usecases/auth/resolveAuthSession'
import { buildCurrentPath } from '../../utils/currentPath'
import Loading from '../Loading/Loading'

type RequireRoleProps = {
  allowedRoles: AccountType[]
  children: JSX.Element
}

/**
 * 許可されたアカウント種別のユーザーだけに子要素を表示する権限ガード。
 * RequireAuth と同じく、'unknown'・'error' からの再確認が終わるまで共通ローディングを表示する。
 *
 * @param props - 許可するアカウント種別と、表示する子要素。
 * @returns 認証状態に応じた表示またはリダイレクト。
 */
const RequireRole = (props: RequireRoleProps) => {
  const location = useLocation()
  const [checking, setChecking] = createSignal(
    authSession.status === 'unknown' || authSession.status === 'error'
  )
  // resolveAuthSession 内で重複フェッチが排除されるため、RequireAuth と同時にマウントされても API 呼び出しは1回のみ
  onMount(async () => {
    try {
      await resolveAuthSession(() => fetchMe({ redirectOnUnauthorized: false }))
    } finally {
      setChecking(false)
    }
  })

  const isAllowed = () => {
    if (authSession.status === 'unknown') return false
    const accountType = authSession.user?.account_type
    if (!accountType) return false
    return props.allowedRoles.includes(accountType)
  }

  return (
    <Switch>
      <Match when={checking() || authSession.status === 'unknown'}>
        <Loading />
      </Match>

      <Match when={authSession.status === 'error'}>
        <div class="mx-auto w-full max-w-3xl p-6 text-sm text-text-muted">
          認証情報の取得に失敗しました。ページを再読み込みしてください。
        </div>
      </Match>

      <Match when={isAllowed()}>{props.children}</Match>

      <Match when={authSession.status === 'unauthenticated'}>
        <Navigate href={buildLoginRedirectPath(buildCurrentPath(location))} />
      </Match>

      <Match when={true}>
        <Navigate href="/403" />
      </Match>
    </Switch>
  )
}

export default RequireRole
