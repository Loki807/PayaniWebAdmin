/** A file returned by an NSwag client (every client declares the same shape). */
export interface DownloadedFile {
  data: Blob;
  fileName?: string;
}

/** Saves a downloaded file through a temporary link, using the server's file name when it sent one. */
export function saveFile(file: DownloadedFile, fallbackName: string): void {
  const url = URL.createObjectURL(file.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.fileName || fallbackName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
