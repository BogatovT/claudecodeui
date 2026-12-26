import { api, readApiErrorMessage } from '@/shared/api';
import type { UploadProgressHandler } from '@/shared/api';
import { MAX_CHAT_ATTACHMENT_SIZE_BYTES } from '@/shared/constants';

/**
 * Splits files into requests no larger than one file may be. A reverse proxy
 * caps the size of a request, and it is set for a single file of the largest
 * size: ten such files in one request would be refused as a whole.
 */
function splitIntoRequests(files: File[]): File[][] {
  const requests: File[][] = [];
  let bytes = 0;
  for (const file of files) {
    if (requests.length === 0 || bytes + file.size > MAX_CHAT_ATTACHMENT_SIZE_BYTES) {
      requests.push([]);
      bytes = 0;
    }
    requests[requests.length - 1].push(file);
    bytes += file.size;
  }
  return requests;
}

/**
 * Used by the chat composer to upload files with a correlation ID and readable
 * failures. `onProgress` follows the bytes sent, over all requests together.
 */
export async function uploadAttachmentFiles(files: File[], requestId: string, onProgress?: UploadProgressHandler): Promise<unknown[]> {
  const requests = splitIntoRequests(files);
  if (requests.length <= 1) return uploadRequest(files, requestId, onProgress);

  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  const attachments: unknown[] = [];
  let sentBytes = 0;
  for (const request of requests) {
    const before = sentBytes;
    attachments.push(...await uploadRequest(request, requestId, onProgress
      && ((sent) => onProgress(Math.min(before + sent, totalBytes), totalBytes))));
    sentBytes += request.reduce((sum, file) => sum + file.size, 0);
  }
  return attachments;
}

async function uploadRequest(files: File[], requestId: string, onProgress?: UploadProgressHandler): Promise<unknown[]> {
  if (files.length === 0) return [];

  const formData = new FormData();
  files.forEach((file) => formData.append('files', file));
  const failure = (message: string, phase: string, status?: number, reference = requestId) => {
    // Do not log filenames, file data, auth headers or raw fetch/parser errors.
    console.warn({ event: 'attachment_upload_failed', requestId: reference, phase, status });
    return new Error(`${message} Reference: ${reference}`);
  };

  let response: Response;
  try {
    response = await api.assets.uploadFiles(formData, requestId, onProgress);
  } catch {
    throw failure('Upload connection failed. Check your connection and try again.', 'network');
  }

  const headerId = response.headers.get('X-Upload-Request-ID');
  const reference = headerId && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(headerId)
    ? headerId : requestId;
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    throw failure(readApiErrorMessage(body) ?? `Upload failed (HTTP ${response.status}).`,
      'http', response.status, reference);
  }

  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw failure('The upload response was interrupted or invalid. Please try attaching the files again.',
      'response', response.status, reference);
  }
  if (!result || typeof result !== 'object' || !('attachments' in result)
    || !Array.isArray(result.attachments) || result.attachments.length !== files.length) {
    throw failure('File upload returned an incomplete result. Please try attaching the files again.',
      'metadata', response.status, reference);
  }
  return result.attachments;
}
