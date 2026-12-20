import { queryOptions } from '@tanstack/solid-query'
import type { NameFolderDTO } from '../types/api'
import { fetchMasterData } from './masterData'

/** 楽曲名順フォルダqueryのkey factory。 */
export const nameFolderQueryKeys = {
  all: () => ['name-folders'] as const,
}

/**
 * 楽曲名順フォルダマスタを取得する。
 *
 * @returns キャッシュ済みマスターデータに含まれる楽曲名順フォルダ一覧（sort_order昇順）。
 */
export const fetchNameFolders = async (): Promise<NameFolderDTO[]> => {
  const masterData = await fetchMasterData()
  return masterData.name_folders
}

/**
 * 楽曲名順フォルダ一覧のquery optionsを生成する。全マスタのキャッシュは取得層で再利用する。
 *
 * @returns セッション中に再利用する楽曲名順フォルダ一覧のquery options。
 */
export const nameFoldersQueryOptions = () =>
  queryOptions({
    queryKey: nameFolderQueryKeys.all(),
    queryFn: fetchNameFolders,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    networkMode: 'always',
  })
