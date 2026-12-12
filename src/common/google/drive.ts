/**
 * Google Drive storage for the backup file.
 *
 * The file lives in Drive's hidden application folder (`appDataFolder`), so it
 * does not clutter the user's Drive and is only reachable by this extension.
 * It requires an OAuth client owned by whoever runs this build, with the
 * `drive.appdata` scope and the extension's redirect URI registered; see the
 * README.
 */

const DRIVE_API = "https://www.googleapis.com/drive/v3";
const UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";

export const BACKUP_FILE_NAME = "fmg-backup.json";

/** Scope that grants access only to this extension's own hidden folder. */
export const DRIVE_SCOPE =
  "https://www.googleapis.com/auth/drive.appdata openid email profile";

export interface DriveFileInfo {
  id: string;
  modifiedTime: string;
  size?: number;
}

const authHeaders = (token: string) => ({
  Authorization: `Bearer ${token}`,
});

const ensureOk = async (response: Response, what: string) => {
  if (response.ok) return response;

  const detail = await response.text().catch(() => "");
  throw new Error(
    `${what} failed with HTTP ${response.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`
  );
};

/** Finds the backup file, or returns null when the account has none yet. */
export const findBackupFile = async (
  token: string
): Promise<DriveFileInfo | null> => {
  const params = new URLSearchParams({
    spaces: "appDataFolder",
    q: `name='${BACKUP_FILE_NAME}' and trashed=false`,
    fields: "files(id,modifiedTime,size)",
    pageSize: "1",
  });

  const response = await ensureOk(
    await fetch(`${DRIVE_API}/files?${params}`, {
      headers: authHeaders(token),
    }),
    "Drive file lookup"
  );

  const payload = (await response.json()) as { files?: DriveFileInfo[] };
  return payload.files?.[0] ?? null;
};

/** Creates or replaces the backup file and returns its new metadata. */
export const uploadBackupFile = async (
  token: string,
  content: string
): Promise<DriveFileInfo> => {
  const existing = await findBackupFile(token);

  const metadata = existing
    ? { name: BACKUP_FILE_NAME }
    : { name: BACKUP_FILE_NAME, parents: ["appDataFolder"] };

  const boundary = `fmg-${Date.now().toString(16)}`;
  const body =
    `--${boundary}\r\n` +
    "Content-Type: application/json; charset=UTF-8\r\n\r\n" +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    "Content-Type: application/json; charset=UTF-8\r\n\r\n" +
    `${content}\r\n` +
    `--${boundary}--`;

  const url = existing
    ? `${UPLOAD_API}/files/${existing.id}?uploadType=multipart&fields=id,modifiedTime,size`
    : `${UPLOAD_API}/files?uploadType=multipart&fields=id,modifiedTime,size`;

  const response = await ensureOk(
    await fetch(url, {
      method: existing ? "PATCH" : "POST",
      headers: {
        ...authHeaders(token),
        "Content-Type": `multipart/related; boundary=${boundary}`,
      },
      body,
    }),
    "Drive backup upload"
  );

  return (await response.json()) as DriveFileInfo;
};

/** Downloads the backup file contents, or null when there is no file yet. */
export const downloadBackupFile = async (
  token: string
): Promise<{ info: DriveFileInfo; content: string } | null> => {
  const file = await findBackupFile(token);
  if (!file) return null;

  const response = await ensureOk(
    await fetch(
      `${DRIVE_API}/files/${file.id}?alt=media&fields=id,modifiedTime`,
      { headers: authHeaders(token) }
    ),
    "Drive backup download"
  );

  return { info: file, content: await response.text() };
};
