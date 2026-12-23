/*
SPDX-FileCopyrightText: 2026 Humdek, University of Bern
SPDX-License-Identifier: MPL-2.0
*/
import { permissionAwareApiClient } from '../base.api';
import { API_CONFIG } from '../../config/api.config';
import type { IBaseApiResponse } from '../../types/responses/common/response-envelope.types';
import type { IQueryPreviewData, IQueryPreviewRequest } from '@tpfwb/shared';
import type {
  IDataTablesListResponse,
  IDataTablesListParams,
  IDataRowsResponse,
  IDataRowsParams,
  IDataTableColumnsResponse,
  IDataTableColumnsParams,
  IDeleteColumnsRequest,
  IDeleteColumnsResponse,
  IUpdateColumnDisplayNameRequest,
  IUpdateColumnDisplayNameResponse,
  IUpdateTableDisplayNameRequest,
  IUpdateTableDisplayNameResponse,
  IDeleteRecordResponse,
  IDeleteTableResponse,
  IDataExportTableParams,
  IBulkDataExportRequest,
  IEraseDataTableRequest,
  IEraseDataTableResponse,
  IExcludeRecordRequest,
  IIncludeRecordRequest,
  IRecordExclusionResponse,
} from '../../types/responses/admin';

function appendBoolParam(params: Record<string, string>, key: string, value: boolean | undefined): void {
  if (value === true) {
    params[key] = 'true';
  }
}

export const AdminDataApi = {
  async listDataTables(params?: IDataTablesListParams): Promise<IDataTablesListResponse> {
    const queryParams: Record<string, string> = {};
    if (params?.deleted !== undefined) {
      queryParams.deleted = params.deleted;
    }
    const response =
      Object.keys(queryParams).length > 0
        ? await permissionAwareApiClient.get<IBaseApiResponse<IDataTablesListResponse>>(
            API_CONFIG.ENDPOINTS.ADMIN_DATA_TABLES_LIST,
            { params: queryParams },
          )
        : await permissionAwareApiClient.get<IBaseApiResponse<IDataTablesListResponse>>(
            API_CONFIG.ENDPOINTS.ADMIN_DATA_TABLES_LIST,
          );
    return response.data.data;
  },

  async getDataRows(params: IDataRowsParams): Promise<IDataRowsResponse> {
    const queryParams: Record<string, string> = {
      table_name: params.table_name,
    };
    if (params.user_id !== undefined) queryParams.user_id = String(params.user_id);
  // Always request all rows and handle deleted visibility on client by hiding delete action when already deleted
    if (params.exclude_deleted !== undefined) queryParams.exclude_deleted = String(params.exclude_deleted);
    if (params.language_id !== undefined) queryParams.language_id = String(params.language_id);
    appendBoolParam(queryParams, 'include_test', params.include_test);
    appendBoolParam(queryParams, 'include_excluded', params.include_excluded);
    if (params.page !== undefined) queryParams.page = String(params.page);
    if (params.page_size !== undefined) queryParams.page_size = String(params.page_size);
    if (params.sort !== undefined) queryParams.sort = params.sort;
    if (params.direction !== undefined) queryParams.direction = params.direction;
    if (params.filter) queryParams.filter = JSON.stringify(params.filter);
    if (params.q) queryParams.q = params.q;

    const response = await permissionAwareApiClient.get<IBaseApiResponse<IDataRowsResponse>>(
      API_CONFIG.ENDPOINTS.ADMIN_DATA_ROWS_GET,
      { params: queryParams }
    );
    return response.data.data;
  },

  async getTableColumns(tableName: string, params?: IDataTableColumnsParams): Promise<IDataTableColumnsResponse> {
    const queryParams: Record<string, string> = {};
    if (params?.deleted !== undefined) {
      queryParams.deleted = params.deleted;
    }
    const response =
      Object.keys(queryParams).length > 0
        ? await permissionAwareApiClient.get<IBaseApiResponse<IDataTableColumnsResponse>>(
            API_CONFIG.ENDPOINTS.ADMIN_DATA_TABLE_COLUMNS_GET,
            tableName,
            { params: queryParams },
          )
        : await permissionAwareApiClient.get<IBaseApiResponse<IDataTableColumnsResponse>>(
            API_CONFIG.ENDPOINTS.ADMIN_DATA_TABLE_COLUMNS_GET,
            tableName,
          );
    return response.data.data;
  },

  async deleteColumns(tableName: string, body: IDeleteColumnsRequest): Promise<IDeleteColumnsResponse> {
    const response = await permissionAwareApiClient.delete<IBaseApiResponse<IDeleteColumnsResponse>>(
      API_CONFIG.ENDPOINTS.ADMIN_DATA_TABLE_COLUMNS_DELETE,
      tableName,
      {
        data: body,
      }
    );
    return response.data.data;
  },

  async updateColumnDisplayName(tableName: string, body: IUpdateColumnDisplayNameRequest): Promise<IUpdateColumnDisplayNameResponse> {
    const response = await permissionAwareApiClient.patch<IBaseApiResponse<IUpdateColumnDisplayNameResponse>>(
      API_CONFIG.ENDPOINTS.ADMIN_DATA_TABLE_COLUMN_DISPLAY_NAME_PATCH,
      body,
      tableName
    );
    return response.data.data;
  },

  async updateTableDisplayName(tableName: string, body: IUpdateTableDisplayNameRequest): Promise<IUpdateTableDisplayNameResponse> {
    const response = await permissionAwareApiClient.patch<IBaseApiResponse<IUpdateTableDisplayNameResponse>>(
      API_CONFIG.ENDPOINTS.ADMIN_DATA_TABLE_DISPLAY_NAME_PATCH,
      body,
      tableName
    );
    return response.data.data;
  },

  async deleteRecord(recordId: number, tableName: string, opts?: { own_entries_only?: boolean }): Promise<IDeleteRecordResponse> {
    const params: Record<string, string> = { table_name: tableName };
    if (opts?.own_entries_only === false) params.own_entries_only = 'false';
    const response = await permissionAwareApiClient.delete<IBaseApiResponse<IDeleteRecordResponse>>(
      API_CONFIG.ENDPOINTS.ADMIN_DATA_RECORD_DELETE,
      recordId,
      { params }
    );
    return response.data.data;
  },

  async deleteTable(tableName: string): Promise<IDeleteTableResponse> {
    const response = await permissionAwareApiClient.delete<IBaseApiResponse<IDeleteTableResponse>>(API_CONFIG.ENDPOINTS.ADMIN_DATA_TABLE_DELETE, tableName);
    return response.data.data;
  },

  async eraseTable(tableId: number, body: IEraseDataTableRequest): Promise<IEraseDataTableResponse> {
    const response = await permissionAwareApiClient.post<IBaseApiResponse<IEraseDataTableResponse>>(
      API_CONFIG.ENDPOINTS.ADMIN_DATA_TABLE_ERASE,
      body,
      tableId,
    );
    return response.data.data;
  },

  async excludeRecord(tableId: number, recordId: number, body: IExcludeRecordRequest): Promise<IRecordExclusionResponse> {
    const response = await permissionAwareApiClient.post<IBaseApiResponse<IRecordExclusionResponse>>(
      API_CONFIG.ENDPOINTS.ADMIN_DATA_RECORD_EXCLUDE,
      body,
      tableId,
      recordId,
    );
    return response.data.data;
  },

  async includeRecord(tableId: number, recordId: number, body?: IIncludeRecordRequest): Promise<IRecordExclusionResponse> {
    const response = await permissionAwareApiClient.post<IBaseApiResponse<IRecordExclusionResponse>>(
      API_CONFIG.ENDPOINTS.ADMIN_DATA_RECORD_INCLUDE,
      body ?? {},
      tableId,
      recordId,
    );
    return response.data.data;
  },

  async exportTable(tableName: string, params: IDataExportTableParams): Promise<Blob> {
    const queryParams: Record<string, string> = { format: params.format };
    if (params.user_id !== undefined) queryParams.user_id = String(params.user_id);
    if (params.language_id !== undefined) queryParams.language_id = String(params.language_id);
    if (params.exclude_deleted !== undefined) queryParams.exclude_deleted = String(params.exclude_deleted);
    appendBoolParam(queryParams, 'include_test', params.include_test);
    appendBoolParam(queryParams, 'include_excluded', params.include_excluded);
    appendBoolParam(queryParams, 'spreadsheet_safe', params.spreadsheet_safe);
    appendBoolParam(queryParams, 'without_names', params.without_names);

    const response = await permissionAwareApiClient.get<Blob>(
      API_CONFIG.ENDPOINTS.ADMIN_DATA_TABLE_EXPORT,
      tableName,
      { params: queryParams, responseType: 'blob' }
    );
    return response.data;
  },

  async downloadAllFiles(
    tableName: string,
    params: { user_id?: number; include_test?: boolean; include_excluded?: boolean },
  ): Promise<Blob> {
    const queryParams: Record<string, string> = { scope: 'all' };
    if (params.user_id !== undefined) queryParams.user_id = String(params.user_id);
    appendBoolParam(queryParams, 'include_test', params.include_test);
    appendBoolParam(queryParams, 'include_excluded', params.include_excluded);

    const response = await permissionAwareApiClient.get<Blob>(
      API_CONFIG.ENDPOINTS.ADMIN_DATA_TABLE_FILES_ZIP,
      tableName,
      { params: queryParams, responseType: 'blob' },
    );
    return response.data;
  },

  async exportTablesZip(body: IBulkDataExportRequest): Promise<Blob> {
    const response = await permissionAwareApiClient.post<Blob>(
      API_CONFIG.ENDPOINTS.ADMIN_DATA_TABLES_EXPORT_BULK,
      body,
      // `params: {}` ensures the wrapper detects this as an Axios config and
      // not a route param (the bulk route is static and takes none).
      { params: {}, responseType: 'blob' }
    );
    return response.data;
  },

  async previewQuery(body: IQueryPreviewRequest): Promise<IQueryPreviewData> {
    const response = await permissionAwareApiClient.post<IBaseApiResponse<IQueryPreviewData>>(
      API_CONFIG.ENDPOINTS.ADMIN_DATA_QUERY_PREVIEW,
      body,
    );
    return response.data.data;
  },
};


