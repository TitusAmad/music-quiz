export interface DeezerPreviewRequest {
  deezer_id: number;
}

export interface DeezerPreviewResult {
  deezer_id: number;
  preview: string | null;
  error: string | null;
}

export interface GetPreviewsParams {
  tracks: DeezerPreviewRequest[];
  startIndex?: number;
  endIndex?: number;
}

export interface GetPreviewsResult {
  results: DeezerPreviewResult[];
}
