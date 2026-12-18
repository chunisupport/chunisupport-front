import assert from 'node:assert/strict'
import test from 'node:test'

import type { RecordFilterDTO } from '../../../../types/api'
import { buildDefaultFilter } from '../../../../utils/recordFilterDefaults'

/**
 * API 設定に必要な環境変数を補って保存フィルターユーティリティを読み込む。
 *
 * @returns 保存フィルターユーティリティモジュール。
 */
const loadStorageModule = async () => {
  process.env.PUBLIC_BACKEND_URL = 'http://localhost:8787'
  process.env.PUBLIC_FRONTEND_URL = 'http://localhost:3000'
  process.env.PUBLIC_DOCUMENTATION_URL = 'https://docs.chunisupport.net'
  process.env.PUBLIC_BOOKMARKLET_URL = 'https://dist.chunisupport.net'
  process.env.PUBLIC_BOOKMARKLET_ENTRYPOINT = 'main.js'
  process.env.PUBLIC_CF_TURNSTILE_SITE_KEY = 'test-turnstile-site-key'
  process.env.PUBLIC_FB_API_KEY = 'test-api-key'
  process.env.PUBLIC_FB_AUTH_DOMAIN = 'test.firebaseapp.com'
  process.env.PUBLIC_FB_PROJECT_ID = 'test-project'
  process.env.PUBLIC_FB_STORAGE_BUCKET = 'test.appspot.com'
  process.env.PUBLIC_FB_MESSAGING_SENDER_ID = '123456789'
  process.env.PUBLIC_FB_APP_ID = 'test-app-id'
  return import('./storage.ts')
}

test('現行スキーマ12の保存フィルターは選択条件を変更せず復元する', async () => {
  // Given: 旧形式への補完を必要としない現行の保存値。
  const { toSavedFilter } = await loadStorageModule()
  const filter = {
    ...buildDefaultFilter(),
    title: '現行条件',
    difficulties: ['MASTER' as const],
    combo_lamp: ['ALL JUSTICE' as const],
    chain_lamp: ['FULL CHAIN PLATINUM' as const],
    unplayedOnly: true,
  }
  const dto: RecordFilterDTO = {
    id: 'current-standard',
    name: '現行通常',
    filter_type: 'standard',
    schema_version: 12,
    filter,
    created_at: '2026-11-12T00:00:00Z',
    updated_at: '2026-11-12T00:00:00Z',
  }

  // When: APIの保存値を画面用に変換する。
  const result = toSavedFilter(dto)

  // Then: AJCの補完などを行わず、そのまま利用可能な条件になる。
  assert.equal(result.isValid, true)
  assert.equal(result.invalidReason, undefined)
  assert.deepEqual(result.filter, filter)
})

test('buildSavedFilterRequest は通常レコード用の保存リクエストを生成する', async () => {
  // Given
  const { buildSavedFilterRequest } = await loadStorageModule()
  const filter = { ...buildDefaultFilter(), title: '高難度' }

  // When
  const result = buildSavedFilterRequest('高難度FC狙い', filter)

  // Then
  assert.equal(result.name, '高難度FC狙い')
  assert.equal(result.filter_type, 'standard')
  assert.equal(result.schema_version, 12)
  assert.deepEqual(result.filter, filter)
})

test('toSavedFilter は旧スキーマのOP対象条件と不足項目を現行形式へ補完する', async () => {
  // Given
  const { toSavedFilter } = await loadStorageModule()
  const {
    favoriteSongsOnly: _favoriteSongsOnly,
    excludeLockedSongs: _excludeLockedSongs,
    combo_lamp: _comboLamp,
    opTargetOnly: _opTargetOnly,
    opTargetType: _opTargetType,
    ...legacyFilterBase
  } = {
    ...buildDefaultFilter(),
    title: 'アルファ',
  }
  const legacyFilter = { ...legacyFilterBase, currentOpTargetOnly: true }
  const dto: RecordFilterDTO = {
    id: '11111111-1111-1111-1111-111111111111',
    name: '高難度',
    filter_type: 'standard',
    schema_version: 3,
    filter: { ...legacyFilter, combo_lamp: ['ALL JUSTICE', 'FULL COMBO', null] },
    created_at: '2026-06-15T12:00:00Z',
    updated_at: '2026-06-15T12:00:00Z',
  }

  // When
  const result = toSavedFilter(dto)

  // Then
  assert.equal(result.id, dto.id)
  assert.equal(result.name, dto.name)
  assert.equal(result.schemaVersion, 3)
  assert.equal(result.isValid, true)
  assert.deepEqual(result.filter, {
    ...legacyFilterBase,
    combo_lamp: ['ALL JUSTICE', 'FULL COMBO', null, 'ALL JUSTICE CRITICAL'],
    opTargetOnly: true,
    opTargetType: 'current',
    favoriteSongsOnly: false,
    excludeLockedSongs: false,
  })
})

test('toSavedFilter はschema 5のALL JUSTICE選択にAJCを補完する', async () => {
  // Given: AJC の選択肢を追加する直前の形式で、ALL JUSTICE だけを選んだ保存値。
  const { toSavedFilter } = await loadStorageModule()
  const dto: RecordFilterDTO = {
    id: '55555555-5555-5555-5555-555555555555',
    name: 'schema 5',
    filter_type: 'standard',
    schema_version: 5,
    filter: { ...buildDefaultFilter(), combo_lamp: ['ALL JUSTICE'] },
    created_at: '2026-06-15T12:00:00Z',
    updated_at: '2026-06-15T12:00:00Z',
  }

  // When: 保存フィルターへ変換する。
  const result = toSavedFilter(dto)

  // Then: 追加前と同じ対象範囲になるよう AJC を補完する。
  assert.equal(result.isValid, true)
  assert.deepEqual(result.filter?.combo_lamp, ['ALL JUSTICE', 'ALL JUSTICE CRITICAL'])
})

test('toSavedFilter はschema 6のOP対象条件を移行しコンボランプをそのまま保持する', async () => {
  // Given
  const { toSavedFilter } = await loadStorageModule()
  const {
    opTargetOnly: _opTargetOnly,
    opTargetType: _opTargetType,
    ...legacyFilterBase
  } = buildDefaultFilter()
  const dto: RecordFilterDTO = {
    id: '22222222-2222-2222-2222-222222222222',
    name: 'schema 6',
    filter_type: 'standard',
    schema_version: 6,
    filter: {
      ...legacyFilterBase,
      currentOpTargetOnly: true,
      combo_lamp: ['ALL JUSTICE'],
    },
    created_at: '2026-06-15T12:00:00Z',
    updated_at: '2026-06-15T12:00:00Z',
  }

  // When
  const result = toSavedFilter(dto)

  // Then
  assert.equal(result.isValid, true)
  assert.equal(result.filter?.opTargetOnly, true)
  assert.equal(result.filter?.opTargetType, 'current')
  assert.deepEqual(result.filter?.combo_lamp, ['ALL JUSTICE'])
})

test('toSavedFilter はschema 7へ未解禁曲除外条件を補完する', async () => {
  // Given
  const { excludeLockedSongs: _excludeLockedSongs, ...legacyFilter } = buildDefaultFilter()
  const { toSavedFilter } = await loadStorageModule()
  const dto: RecordFilterDTO = {
    id: '33333333-3333-3333-3333-333333333333',
    name: 'schema 7',
    filter_type: 'standard',
    schema_version: 7,
    filter: legacyFilter,
    created_at: '2026-06-15T12:00:00Z',
    updated_at: '2026-06-15T12:00:00Z',
  }

  // When
  const result = toSavedFilter(dto)

  // Then
  assert.equal(result.isValid, true)
  assert.equal(result.filter?.excludeLockedSongs, false)
  assert.deepEqual(result.filter?.combo_lamp, legacyFilter.combo_lamp)
})

test('toSavedFilter はschema 8へ単曲レート範囲の既定値を補完する', async () => {
  // Given
  const { rating: _rating, ...legacyFilter } = buildDefaultFilter()
  const { toSavedFilter } = await loadStorageModule()
  const dto: RecordFilterDTO = {
    id: '44444444-4444-4444-4444-444444444444',
    name: 'schema 8',
    filter_type: 'standard',
    schema_version: 8,
    filter: legacyFilter,
    created_at: '2026-09-07T00:00:00Z',
    updated_at: '2026-09-07T00:00:00Z',
  }

  // When
  const result = toSavedFilter(dto)

  // Then
  assert.equal(result.isValid, true)
  assert.deepEqual(result.filter?.rating, { min: null, max: null })
})

test('toSavedFilter はschema 9へ楽曲名順の全フォルダ対象を補完する', async () => {
  // Given
  const { nameFolders: _nameFolders, ...legacyFilter } = buildDefaultFilter()
  const { toSavedFilter } = await loadStorageModule()
  const dto: RecordFilterDTO = {
    id: '55555555-5555-5555-5555-555555555555',
    name: 'schema 9',
    filter_type: 'standard',
    schema_version: 9,
    filter: legacyFilter,
    created_at: '2026-10-07T00:00:00Z',
    updated_at: '2026-10-07T00:00:00Z',
  }

  // When
  const result = toSavedFilter(dto)

  // Then
  assert.equal(result.isValid, true)
  assert.equal(result.filter?.nameFolders, null)
})

test('toSavedFilter はschema 10へ未プレイのみの既定値を補完する', async () => {
  // Given
  const { unplayedOnly: _unplayedOnly, ...legacyFilter } = buildDefaultFilter()
  const { toSavedFilter } = await loadStorageModule()
  const dto: RecordFilterDTO = {
    id: '66666666-6666-6666-6666-666666666666',
    name: 'schema 10',
    filter_type: 'standard',
    schema_version: 10,
    filter: legacyFilter,
    created_at: '2026-10-30T00:00:00Z',
    updated_at: '2026-10-30T00:00:00Z',
  }

  // When
  const result = toSavedFilter(dto)

  // Then
  assert.equal(result.isValid, true)
  assert.equal(result.filter?.unplayedOnly, false)
  assert.deepEqual(result.filter?.combo_lamp, legacyFilter.combo_lamp)
})

test('toSavedFilter はschema 11のFULL CHAIN PLATINUM選択にRAINBOWを補完する', async () => {
  // Given: RAINBOWの選択肢がなかったschema 11の全選択条件。
  const { toSavedFilter } = await loadStorageModule()
  const dto: RecordFilterDTO = {
    id: 'schema-11-standard',
    name: 'schema 11',
    filter_type: 'standard',
    schema_version: 11,
    filter: {
      ...buildDefaultFilter(),
      chain_lamp: ['FULL CHAIN PLATINUM', 'FULL CHAIN GOLD', null],
    },
    created_at: '2026-11-12T00:00:00Z',
    updated_at: '2026-11-12T00:00:00Z',
  }

  // When: APIの保存値を画面用に変換する。
  const result = toSavedFilter(dto)

  // Then: RAINBOWも選択済みになる。
  assert.equal(result.isValid, true)
  assert.deepEqual(result.filter?.chain_lamp, [
    'FULL CHAIN PLATINUM',
    'FULL CHAIN GOLD',
    null,
    'FULL CHAIN RAINBOW',
  ])
})

test('schema 12以降のFULL CHAIN PLATINUM単独選択にはRAINBOWを補完しない', async () => {
  // Given: RAINBOW選択肢の追加後に、意図してPLATINUMだけを選んだschema 12の保存値。
  // 保存形式が今後上がっても、schema 12は補完対象（11以前）に含めない。
  const { toSavedFilter } = await loadStorageModule()
  const dto: RecordFilterDTO = {
    id: 'schema-12-standard',
    name: 'schema 12',
    filter_type: 'standard',
    schema_version: 12,
    filter: { ...buildDefaultFilter(), chain_lamp: ['FULL CHAIN PLATINUM'] },
    created_at: '2026-12-07T00:00:00Z',
    updated_at: '2026-12-07T00:00:00Z',
  }

  // When: APIの保存値を画面用に変換する。
  const result = toSavedFilter(dto)

  // Then: PLATINUMだけの選択がそのまま残る。
  assert.equal(result.isValid, true)
  assert.deepEqual(result.filter?.chain_lamp, ['FULL CHAIN PLATINUM'])
})

test('toSavedFilter は旧スキーマのDTOを古くて無効な保存フィルターとして残す', async () => {
  // Given
  const { toSavedFilter } = await loadStorageModule()
  const dto: RecordFilterDTO = {
    id: '11111111-1111-1111-1111-111111111111',
    name: '旧形式',
    filter_type: 'standard',
    schema_version: 2,
    filter: { title: '旧条件' },
    created_at: '2026-06-15T12:00:00Z',
    updated_at: '2026-06-15T12:00:00Z',
  }

  // When
  const result = toSavedFilter(dto)

  // Then
  assert.equal(result.name, '旧形式')
  assert.equal(result.schemaVersion, 2)
  assert.equal(result.isValid, false)
  assert.equal(result.filter, null)
  assert.equal(result.invalidReason, '古い形式のため無効です。')
})

test('toSavedFilter は現行スキーマでも非オブジェクトの保存値を無効にする', async () => {
  // Given: 現行スキーマで壊れた文字列の保存値。
  const { toSavedFilter } = await loadStorageModule()
  const dto: RecordFilterDTO = {
    id: '77777777-7777-7777-7777-777777777777',
    name: '壊れた値',
    filter_type: 'standard',
    schema_version: 12,
    filter: 'broken',
    created_at: '2026-06-15T12:00:00Z',
    updated_at: '2026-06-15T12:00:00Z',
  }

  // When: 保存フィルターへ変換する。
  const result = toSavedFilter(dto)

  // Then: フィルター値が壊れているため無効になる。
  assert.equal(result.isValid, false)
  assert.equal(result.filter, null)
  assert.equal(result.invalidReason, '保存値が壊れているため無効です。')
})

test('toSavedFilter は無効なスキーマでは正しい形状のフィルターでも無効にする', async () => {
  // Given: 古いスキーマで正しい形状の保存値。
  const { toSavedFilter } = await loadStorageModule()
  const dto: RecordFilterDTO = {
    id: '88888888-8888-8888-8888-888888888888',
    name: '古い有効値',
    filter_type: 'standard',
    schema_version: 2,
    filter: buildDefaultFilter(),
    created_at: '2026-06-15T12:00:00Z',
    updated_at: '2026-06-15T12:00:00Z',
  }

  // When: 保存フィルターへ変換する。
  const result = toSavedFilter(dto)

  // Then: スキーマが古いため無効になる。
  assert.equal(result.isValid, false)
  assert.equal(result.filter, null)
  assert.equal(result.invalidReason, '古い形式のため無効です。')

  const fractional = toSavedFilter({ ...dto, schema_version: 4.5 })
  assert.equal(fractional.isValid, false)
  assert.equal(fractional.filter, null)
})

test('toSavedFilter は現行より新しいスキーマを無効にする', async () => {
  // Given: 新しいバージョンのフロントが保存した、まだ読めない形式の保存値。
  const { SAVED_FILTER_SCHEMA_VERSION, toSavedFilter } = await loadStorageModule()
  const dto: RecordFilterDTO = {
    id: '99999999-9999-9999-9999-999999999999',
    name: '新しい形式',
    filter_type: 'standard',
    schema_version: SAVED_FILTER_SCHEMA_VERSION + 1,
    filter: buildDefaultFilter(),
    created_at: '2026-06-15T12:00:00Z',
    updated_at: '2026-06-15T12:00:00Z',
  }

  // When: 保存フィルターへ変換する。
  const result = toSavedFilter(dto)

  // Then: 対応範囲外のスキーマとして無効になる。
  assert.equal(result.isValid, false)
  assert.equal(result.filter, null)
})
