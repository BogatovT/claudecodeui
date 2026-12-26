/**
 * The name of an uploaded file as the user's browser sent it.
 *
 * Browsers send a multipart file name as UTF-8 bytes, and busboy (under
 * multer, which offers no charset option) reads a parameter without a charset
 * as latin1, so "Отчёт.pdf" arrived as "ÐÑÑÑÑ.pdf". Reading those latin1
 * characters back as bytes restores the name. A name that already holds
 * characters above U+00FF, or whose bytes are not valid UTF-8, is a real
 * latin1 name and is kept.
 *
 * Used by the chat attachment and the file tree uploads.
 */
export function decodeUploadFileName(name: string): string {
  if (typeof name !== 'string' || !name || /[^\u0000-\u00ff]/.test(name) || !/[\u0080-\u00ff]/.test(name)) {
    return name;
  }
  const decoded = Buffer.from(name, 'latin1').toString('utf8');
  return decoded.includes('\uFFFD') ? name : decoded;
}
