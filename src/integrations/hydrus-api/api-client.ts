// Copyright 2026 hyAway contributors
// SPDX-License-Identifier: Apache-2.0

import {
  BaseResponseSchema,
  CleanTagsResponseSchema,
  CreatePageResponseSchema,
  GetClientOptionsResponseSchema,
  GetPageInfoResponseSchema,
  GetPagesResponseSchema,
  GetServicesResponseSchema,
  GetSiblingsAndParentsResponseSchema,
  RequestNewPermissionsResponseSchema,
  SetNotesResponseSchema,
  VerifyAccessKeyResponseSchema,
} from "./models";

import { baseClient } from "./clients/base-client";
import { accessKeyClient } from "./clients/access-key-client";
import {
  refreshSessionKey,
  sessionKeyClient,
} from "./clients/session-key-client";

import type {
  AccessKeyType,
  CanvasType,
  CleanTagsResponse,
  CreatePageOptions,
  CreatePageResponse,
  FavouriteTagsResponse,
  GetClientOptionsResponse,
  GetFileMetadataResponse,
  GetPageInfoResponse,
  GetPagesResponse,
  GetServicesResponse,
  GetSiblingsAndParentsResponse,
  Permission,
  RequestNewPermissionsResponse,
  SearchFilesOptions,
  SearchFilesResponse,
  SearchTagsOptions,
  SearchTagsResponse,
  SetNotesResponse,
  SetRatingOptions,
  UpdateFileTagsOptions,
  VerifyAccessKeyResponse,
} from "./models";

export { refreshSessionKey };

type HydrusTagActionToTagsMap = Partial<Record<number, Array<string>>>;
type HydrusServiceToTagActionsMap = Partial<
  Record<string, HydrusTagActionToTagsMap>
>;

// #region Static API Functions (no auth required)

/**
 * Get API version from a Hydrus endpoint.
 *
 * @permission None - This endpoint has no restricted access.
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#api_version
 */
export async function getApiVersion(signal?: AbortSignal) {
  const response = await baseClient.get(`/api_version`, { signal });
  return BaseResponseSchema.parse(response.data);
}

/**
 * Request new permissions from a Hydrus endpoint.
 * Requires the "review services" dialog to be open in Hydrus client.
 *
 * @permission None - This endpoint has no restricted access.
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#request_new_permissions
 */
export async function requestNewPermissions(
  name: string,
  permitsEverything: boolean,
  basicPermissions?: ReadonlyArray<Permission>,
): Promise<RequestNewPermissionsResponse> {
  const params = permitsEverything
    ? { name, permits_everything: true }
    : { name, basic_permissions: JSON.stringify(basicPermissions) };

  const response = await baseClient.get(`/request_new_permissions`, { params });
  return RequestNewPermissionsResponseSchema.parse(response.data);
}

// #endregion Static API Functions

// #region API Functions

/**
 * Verify access key validity and get its permissions.
 *
 * @permission None - Any access key can verify itself.
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#verify_access_key
 */
export async function verifyAccessKey(
  keyType: AccessKeyType,
  signal?: AbortSignal,
): Promise<VerifyAccessKeyResponse> {
  const client = keyType === "persistent" ? accessKeyClient : sessionKeyClient;
  const response = await client.get("/verify_access_key", { signal });
  return VerifyAccessKeyResponseSchema.parse(response.data);
}

/**
 * Get all services configured in Hydrus.
 *
 * @permission Requires at least one of: Import Files (0), Add Tags (2), Manage Pages (4), or Search Files (3).
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#get_services
 */
export async function getServices(): Promise<GetServicesResponse> {
  const response = await sessionKeyClient.get("/get_services");
  return GetServicesResponseSchema.parse(response.data);
}

/**
 * Search for files matching the given criteria.
 *
 * @permission Requires: Search Files (3)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#get_files_search_files
 */
export async function searchFiles(
  options: SearchFilesOptions,
): Promise<SearchFilesResponse> {
  const { tags, ...rest } = options;
  const response = await sessionKeyClient.get("/get_files/search_files", {
    params: {
      tags: JSON.stringify(tags),
      ...rest,
    },
    // Searches on large libraries can take much longer than typical API calls
    timeout: 30000,
  });
  // Skip Zod — response is just { file_ids?: number[], hashes?: string[] }
  // with no transforms. Parsing 100k+ element arrays was a major bottleneck.
  return response.data as SearchFilesResponse;
}

/**
 * Search for tags matching a partial text input (autocomplete).
 *
 * @permission Requires: Search Files (3) and Add Tags (2)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#add_tags_search_tags
 */
export async function searchTags(
  options: SearchTagsOptions,
): Promise<SearchTagsResponse> {
  const response = await sessionKeyClient.get("/add_tags/search_tags", {
    params: {
      ...options,
      tag_display_type: options.tag_display_type ?? "display",
    },
  });
  // Skip Zod — tag autocomplete can return thousands of results,
  // each just { value: string, count: number } with no transforms.
  return response.data as SearchTagsResponse;
}

/**
 * Clean tags according to Hydrus parsing rules.
 *
 * @permission Requires: Add Tags (2)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#add_tags_clean_tags
 */
export async function cleanTags(
  tags: Array<string>,
): Promise<CleanTagsResponse> {
  const response = await sessionKeyClient.get("/add_tags/clean_tags", {
    params: {
      tags: JSON.stringify(tags),
    },
  });
  return CleanTagsResponseSchema.parse(response.data);
}

/**
 * Get sibling and parent relationships for one or more tags.
 *
 * @permission Requires: Add Tags (2)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#add_tags_get_siblings_and_parents
 */
export async function getSiblingsAndParents(
  tags: Array<string>,
  signal?: AbortSignal,
): Promise<GetSiblingsAndParentsResponse> {
  const response = await sessionKeyClient.get(
    "/add_tags/get_siblings_and_parents",
    {
      params: {
        tags: JSON.stringify(tags),
      },
      signal,
    },
  );
  return GetSiblingsAndParentsResponseSchema.parse(response.data);
}

/**
 * Add or remove a tag mapping for files in an explicit local tag service.
 *
 * @permission Requires: Add Tags (2)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#add_tags_add_tags
 */
export async function updateFileTags(
  options: UpdateFileTagsOptions,
): Promise<void> {
  const { changes, ...fileIdentifiers } = options;

  if (changes.length === 0) return;

  if (changes.some((tagUpdate) => !tagUpdate.serviceKey)) {
    throw new Error("A tag service key is required to update file tags.");
  }

  const serviceKeysToActionsToTags: HydrusServiceToTagActionsMap = {};

  for (const tagUpdate of changes) {
    const actionsToTags =
      serviceKeysToActionsToTags[tagUpdate.serviceKey] ??
      (serviceKeysToActionsToTags[tagUpdate.serviceKey] = {});
    const tags =
      actionsToTags[tagUpdate.action] ?? (actionsToTags[tagUpdate.action] = []);
    tags.push(tagUpdate.tag);
  }

  await sessionKeyClient.post("/add_tags/add_tags", {
    ...fileIdentifiers,
    service_keys_to_actions_to_tags: serviceKeysToActionsToTags,
    override_previously_deleted_mappings: true,
    create_new_deleted_mappings: false,
  });
}

/**
 * Get the client's favourite tags.
 *
 * @permission Requires: Add Tags (2)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#add_tags_get_favourite_tags
 */
export async function getFavouriteTags(): Promise<ReadonlySet<string>> {
  const response = await sessionKeyClient.get("/add_tags/get_favourite_tags");
  // Skip Zod — response contains tag arrays that can be large.
  const data = response.data as FavouriteTagsResponse;
  return new Set(data.favourite_tags);
}

/**
 * Add or remove tags from the client's favourite tags list.
 *
 * @permission Requires: Add Tags (2)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#add_tags_set_favourite_tags
 */
export async function setFavouriteTags(params: {
  add?: Array<string>;
  remove?: Array<string>;
}): Promise<FavouriteTagsResponse> {
  const response = await sessionKeyClient.post(
    "/add_tags/set_favourite_tags",
    params,
  );
  return response.data as FavouriteTagsResponse;
}

/**
 * Get metadata for the specified file IDs.
 *
 * @permission Requires: Search Files (3)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#get_files_file_metadata
 */
export async function getFileMetadata(
  file_ids: Array<number>,
  only_return_basic_information = false,
): Promise<GetFileMetadataResponse> {
  const response = await sessionKeyClient.get("/get_files/file_metadata", {
    params: {
      file_ids: JSON.stringify(file_ids),
      create_new_file_ids: false,
      detailed_url_information: false,
      only_return_basic_information,
      include_blurhash: !only_return_basic_information,
      include_milliseconds: false,
      include_notes: !only_return_basic_information,
      include_services_object: false,
      include_file_viewing_statistics: !only_return_basic_information,
    },
  });
  // Skip Zod — validating 128 files × 20+ fields per batch was expensive.
  // Only apply the width/height null→200 defaults that the schema transforms did.
  const data = response.data as GetFileMetadataResponse;
  for (const file of data.metadata) {
    // Raw API sends null for files without dimensions (e.g. audio).
    // The cast above erases nullability, so use bracket access to bypass the type.
    (file as Record<string, unknown>).width ??= 200;
    (file as Record<string, unknown>).height ??= 200;
  }
  return data;
}

/**
 * Get all pages from the Hydrus client.
 *
 * @permission Requires: Manage Pages (4)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#manage_pages_get_pages
 */
export async function getPages(): Promise<GetPagesResponse> {
  const response = await sessionKeyClient.get("/manage_pages/get_pages");
  return GetPagesResponseSchema.parse(response.data);
}

/**
 * Get info for a specific page.
 *
 * @permission Requires: Manage Pages (4)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#manage_pages_get_page_info
 */
export async function getPageInfo(
  pageKey: string,
  simple = true,
): Promise<GetPageInfoResponse> {
  const response = await sessionKeyClient.get("/manage_pages/get_page_info", {
    params: {
      page_key: pageKey,
      simple,
    },
  });
  return GetPageInfoResponseSchema.parse(response.data);
}

/**
 * Refresh a page in the Hydrus client.
 *
 * @permission Requires: Manage Pages (4)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#manage_pages_refresh_page
 */
export async function refreshPage(pageKey: string): Promise<void> {
  await sessionKeyClient.post("/manage_pages/refresh_page", {
    page_key: pageKey,
  });
}

/**
 * Focus a page in the Hydrus client.
 *
 * @permission Requires: Manage Pages (4)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#manage_pages_focus_page
 */
export async function focusPage(pageKey: string): Promise<void> {
  await sessionKeyClient.post("/manage_pages/focus_page", {
    page_key: pageKey,
  });
}

/**
 * Close a page in the Hydrus client.
 *
 * @permission Requires: Manage Pages (4)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#manage_pages_close_page
 */
export async function closePage(pageKey: string): Promise<void> {
  await sessionKeyClient.post("/manage_pages/close_page", {
    page_key: pageKey,
  });
}

/**
 * Create a new page in the Hydrus client.
 *
 * @permission Requires: Manage Pages (4)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#manage_pages_new_page
 */
export async function createPage(
  options: CreatePageOptions,
): Promise<CreatePageResponse> {
  const response = await sessionKeyClient.post(
    "/manage_pages/new_page",
    options,
  );
  return CreatePageResponseSchema.parse(response.data);
}

/**
 * Get client options from Hydrus.
 *
 * @permission Requires: Manage Database (6)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#manage_database_get_client_options
 */
export async function getClientOptions(): Promise<GetClientOptionsResponse> {
  const response = await sessionKeyClient.get(
    "/manage_database/get_client_options",
  );
  return GetClientOptionsResponseSchema.parse(response.data);
}

// #region File Management

export type FileIdentifiers =
  | { file_ids: Array<number> }
  | { hashes: Array<string> }
  | { hash: string }
  | { file_id: number };

export type AddFilesToPageOptions = FileIdentifiers & {
  page_key: string;
};

export type DeleteFilesOptions = FileIdentifiers & {
  file_service_key?: string;
  reason?: string;
};

export type UndeleteFilesOptions = FileIdentifiers & {
  file_service_key?: string;
};

/**
 * Add files to an existing media page in the Hydrus client.
 *
 * @permission Requires: Manage Pages (4)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#manage_pages_add_files
 */
export async function addFilesToPage(
  options: AddFilesToPageOptions,
): Promise<void> {
  await sessionKeyClient.post("/manage_pages/add_files", options);
}

/**
 * Send files to the trash.
 *
 * @permission Requires: Import Files (0)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#add_files_delete_files
 */
export async function deleteFiles(options: DeleteFilesOptions): Promise<void> {
  await sessionKeyClient.post("/add_files/delete_files", options);
}

/**
 * Restore files from the trash.
 *
 * @permission Requires: Import Files (0)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#add_files_undelete_files
 */
export async function undeleteFiles(
  options: UndeleteFilesOptions,
): Promise<void> {
  await sessionKeyClient.post("/add_files/undelete_files", options);
}

/**
 * Archive files (remove from inbox).
 *
 * @permission Requires: Import Files (0)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#add_files_archive_files
 */
export async function archiveFiles(options: FileIdentifiers): Promise<void> {
  await sessionKeyClient.post("/add_files/archive_files", options);
}

/**
 * Unarchive files (put back in inbox).
 *
 * @permission Requires: Import Files (0)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#add_files_unarchive_files
 */
export async function unarchiveFiles(options: FileIdentifiers): Promise<void> {
  await sessionKeyClient.post("/add_files/unarchive_files", options);
}

// #endregion File Management

// #region File Viewing Statistics

export interface IncrementFileViewtimeOptions {
  /** File identifier (one of file_id, file_ids, hash, hashes) */
  file_id: number;
  /** The canvas type - always use CLIENT_API (4) for this app */
  canvas_type: CanvasType;
  /** Timestamp when the user started viewing the file (seconds, optional) */
  timestamp?: number;
  /** Number of views to add (default: 1) */
  views?: number;
  /** How long the user viewed the file for (seconds) */
  viewtime: number;
}

/**
 * Increment file view time in Hydrus file viewing statistics.
 * This is a fire-and-forget operation - errors are silently ignored.
 *
 * @permission Requires: Edit Times (11)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#edit_times_increment_file_viewtime
 */
export async function incrementFileViewtime(
  options: IncrementFileViewtimeOptions,
): Promise<void> {
  await sessionKeyClient.post("/edit_times/increment_file_viewtime", options);
}

export interface SetFileViewtimeOptions {
  /** File identifier */
  file_id: number;
  /** The canvas type to clear */
  canvas_type: CanvasType;
  /** Timestamp when the user last viewed the file (seconds, optional) */
  timestamp?: number;
  /** Total number of views to set */
  views: number;
  /** Total viewtime to set (seconds) */
  viewtime: number;
}

/**
 * Set fixed values in the file viewing statistics system.
 * Used to reset/clear viewtime and views by setting them to 0.
 *
 * @permission Requires: Edit Times (11)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#edit_times_set_file_viewtime
 */
export async function setFileViewtime(
  options: SetFileViewtimeOptions,
): Promise<void> {
  await sessionKeyClient.post("/edit_times/set_file_viewtime", options);
}

// #endregion File Viewing Statistics

// #region Notes

export type SetNotesOptions = {
  /** File identifier */
  file_id?: number;
  /** SHA256 hash identifier */
  hash?: string;
  /** Note names mapped to note content */
  notes: Record<string, string>;
  /** Leave false for direct user edits so Hydrus strictly overwrites names. */
  merge_cleverly?: boolean;
  extend_existing_note_if_possible?: boolean;
  conflict_resolution?: 0 | 1 | 2 | 3;
};

export type DeleteNotesOptions = {
  /** File identifier */
  file_id?: number;
  /** SHA256 hash identifier */
  hash?: string;
  /** Note names to delete */
  note_names: Array<string>;
};

/**
 * Add or update notes for a file.
 *
 * @permission Requires: Edit File Notes (7)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#add_notes_set_notes
 */
export async function setNotes(
  options: SetNotesOptions,
): Promise<SetNotesResponse> {
  const response = await sessionKeyClient.post("/add_notes/set_notes", options);
  return SetNotesResponseSchema.parse(response.data);
}

/**
 * Delete notes from a file.
 *
 * @permission Requires: Edit File Notes (7)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#add_notes_delete_notes
 */
export async function deleteNotes(options: DeleteNotesOptions): Promise<void> {
  await sessionKeyClient.post("/add_notes/delete_notes", options);
}

// #endregion Notes

// #region Ratings

/**
 * Set a rating for a file.
 *
 * Rating values by service type:
 * - Like/Dislike: `true` (like), `false` (dislike), `null` (unset)
 * - Numerical: integer (number of stars), `null` (unset)
 * - Inc/Dec: integer (0 is minimum)
 *
 * @permission Requires: Edit Ratings (9)
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#edit_ratings_set_rating
 */
export async function setRating(options: SetRatingOptions): Promise<void> {
  await sessionKeyClient.post("/edit_ratings/set_rating", options);
}

/**
 * Get the custom SVG icon for a rating service.
 * Use this when a rating service has `star_shape: "svg"`.
 *
 * @permission Requires: At least one of Import Files (0), Add Tags (2), Manage Pages (4), or Search Files (3).
 * @see https://hydrusnetwork.github.io/hydrus/developer_api.html#get_service_rating_svg
 */
export async function getServiceRatingSvg(serviceKey: string): Promise<string> {
  const response = await sessionKeyClient.get<string>(
    "/get_service_rating_svg",
    {
      params: { service_key: serviceKey },
      responseType: "text",
    },
  );
  return response.data;
}

// #endregion Ratings
// #endregion API Functions
