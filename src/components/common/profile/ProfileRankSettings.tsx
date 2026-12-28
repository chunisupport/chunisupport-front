import type { JSX } from 'solid-js'
import { Show } from 'solid-js'
import { isFeatureEnabled } from '../../../lib/featureFlags'
import {
  profileRankTotalVisible,
  profileRankVisible,
  updateProfileRankTotalVisible,
  updateProfileRankVisible,
} from '../../../stores/profileRankPreferences'
import { CheckboxField } from '../CheckboxField'
import { PROFILE_RANK_SETTINGS_COPY } from './UserNameplate.constants'

/**
 * プロフィールカードの順位と全ユーザー数の表示を切り替えるUIを表示する。
 * 設定は端末に保存し、自分と他のユーザーのカードの両方に適用する。
 *
 * @returns 順位の表示設定のJSX要素。
 */
export const ProfileRankSettings = (): JSX.Element => (
  <div>
    <p class="mb-2 text-sm text-text-muted">{PROFILE_RANK_SETTINGS_COPY.label}</p>
    <div class="grid gap-3">
      <CheckboxField
        label={PROFILE_RANK_SETTINGS_COPY.rank}
        checked={profileRankVisible()}
        onChange={updateProfileRankVisible}
      />
      <Show when={isFeatureEnabled('rank_total_users')}>
        <CheckboxField
          label={PROFILE_RANK_SETTINGS_COPY.total}
          checked={profileRankTotalVisible()}
          disabled={!profileRankVisible()}
          onChange={updateProfileRankTotalVisible}
        />
      </Show>
    </div>
  </div>
)
