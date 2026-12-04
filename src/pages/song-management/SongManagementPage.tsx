import { createQuery } from '@tanstack/solid-query'
import { Show } from 'solid-js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { masterDataQueryOptions, versionsQueryOptions } from '../../queries/masterData'
import { nameFoldersQueryOptions } from '../../queries/nameFolders'
import StandardSongCreateSection from './components/StandardSongCreateSection'
import StandardSongEditSection from './components/StandardSongEditSection'
import WorldsendSongCreateSection from './components/WorldsendSongCreateSection'
import WorldsendSongEditSection from './components/WorldsendSongEditSection'
import { SONG_MANAGEMENT_SECTION_COPY } from './constants'
import { createStandardSongManagement } from './hooks/createStandardSongManagement'
import { createWorldsendSongManagement } from './hooks/createWorldsendSongManagement'

type SongManagementPageProps = {
  title: string
  canCreate: boolean
  canDelete: boolean
  /** 管理用の属性・欠落フィルターを表示するか */
  showAdvancedFilters: boolean
}

/**
 * 権限を持つユーザー向けの楽曲管理画面を描画します。
 * 通常楽曲およびWORLD'S END楽曲の追加・更新・削除・復活操作を提供します。
 *
 * @param props 画面タイトルと許可する操作を含むプロパティ
 * @returns 楽曲管理UI
 */
const SongManagementPage = (props: SongManagementPageProps) => {
  useDocumentTitle(props.title)

  const masterDataQuery = createQuery(masterDataQueryOptions)
  /** @returns 取得済みのマスターデータ。未取得の場合は undefined。 */
  const masterData = () => masterDataQuery.data
  const versionsQuery = createQuery(versionsQueryOptions)
  /** @returns 取得済みのバージョン一覧。未取得の場合は空配列。 */
  const versions = () => versionsQuery.data?.versions ?? []
  const nameFoldersQuery = createQuery(nameFoldersQueryOptions)
  /** @returns 取得済みの名前フォルダ一覧。未取得の場合は空配列。 */
  const nameFolders = () => nameFoldersQuery.data ?? []
  const standard = createStandardSongManagement(masterData, versions)
  const worldsend = createWorldsendSongManagement(masterData, versions)

  const genres = () => masterData()?.genres ?? []

  return (
    <div class="song-management mx-auto w-full max-w-6xl p-4 space-y-6">
      <style>{`
        .song-management input[type='number'] {
          appearance: textfield;
          -moz-appearance: textfield;
        }

        .song-management input[type='number']::-webkit-outer-spin-button,
        .song-management input[type='number']::-webkit-inner-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
      `}</style>
      <div>
        <h1 class="text-2xl font-semibold">{props.title}</h1>
        <p class="mt-2 text-sm text-text-muted">{SONG_MANAGEMENT_SECTION_COPY.description}</p>
      </div>

      <StandardSongEditSection
        management={standard}
        masterDataLoading={masterDataQuery.isPending || versionsQuery.isPending}
        genres={genres()}
        versions={versions()}
        nameFolders={nameFolders()}
        canDelete={props.canDelete}
        showAdvancedFilters={props.showAdvancedFilters}
      />

      <WorldsendSongEditSection
        management={worldsend}
        standardSongs={standard.songs()}
        standardSongsLoading={standard.songsLoading()}
        masterDataLoading={masterDataQuery.isPending || versionsQuery.isPending}
        genres={genres()}
        versions={versions()}
        nameFolders={nameFolders()}
        canDelete={props.canDelete}
        showAdvancedFilters={props.showAdvancedFilters}
      />

      <Show when={props.canCreate}>
        <StandardSongCreateSection management={standard} genres={genres()} />
        <WorldsendSongCreateSection
          management={worldsend}
          standardSongs={standard.songs()}
          standardSongsLoading={standard.songsLoading()}
          genres={genres()}
        />
      </Show>
    </div>
  )
}

export default SongManagementPage
