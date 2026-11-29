import { strToU8, zipSync } from "fflate";

function downloadBlob(filename: string, data: BlobPart, type: string) {
  const blob = new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

/** The basename a single-file download uses. */
export function downloadFileName(path: string) {
  return path.slice(path.lastIndexOf("/") + 1) || path;
}

/** Builds a zip whose entries keep each file's path. */
export function createFilesZip(
  files: readonly { target: string; content: string }[],
) {
  const entries: Record<string, Uint8Array> = {};
  for (const file of files) {
    entries[file.target] = strToU8(file.content);
  }
  return zipSync(entries);
}

/** Saves one text file under its basename. */
export function downloadTextFile(path: string, content: string) {
  downloadBlob(downloadFileName(path), content, "text/plain;charset=utf-8");
}

/** Saves the files as a zip, keeping each file's path inside the archive. */
export function downloadFilesZip(
  archiveName: string,
  files: readonly { target: string; content: string }[],
) {
  downloadBlob(
    archiveName.endsWith(".zip") ? archiveName : `${archiveName}.zip`,
    createFilesZip(files),
    "application/zip",
  );
}
