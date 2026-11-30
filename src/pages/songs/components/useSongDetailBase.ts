import { useNavigate } from '@solidjs/router'
import { createMemo, createResource } from 'solid-js'
import { fetchMasterData, fetchVersions } from '../../../queries/masterData'
import {
  getShortVersionName,
  resolveVersionNameByReleaseDate,
} from '../../../utils/versionConverter'

type ReleaseSong = {
  release: string | null
}

/**
 * 楽曲詳細で共通のマスタ参照、バージョン名、戻る操作を提供する。
 *
 * @param song - 表示中の楽曲を返すアクセサ。
 * @returns 楽曲詳細で参照するデータと戻る操作。
 */
export const useSongDetailBase = (song: () => ReleaseSong | undefined) => {
  const navigate = useNavigate()
  const [masterData] = createResource(fetchMasterData)
  const [versionData] = createResource(fetchVersions)

  const songVersionName = createMemo(() => {
    const currentSong = song()
    const versions = versionData.error ? undefined : versionData()?.versions
    if (!currentSong || !versions) return '不明'

    return getShortVersionName(resolveVersionNameByReleaseDate(currentSong.release, versions))
  })

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1)
      return
    }
    navigate('/songs')
  }

  return {
    masterData: () => (masterData.error ? undefined : masterData()),
    songVersionName,
    handleBack,
  }
}
