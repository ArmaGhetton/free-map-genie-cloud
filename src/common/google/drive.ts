/**
 * Google Drive storage for the backup file.
 *
 * Uses the `drive.file` scope on purpose: it grants access only to the files
 * this app created, which is exactly what a backup needs, and Google treats it
 * as a non-sensitive scope (no app verification). The file is a normal
 * `fmg-backup.json` in the user's Drive, so they can see it, copy it, or delete
 * it by hand. `drive.appdata` would hide it in an app folder but requires
 * verification before anyone outside a test group can sign in.
 */

const DRIVE_API = "https://www.googleapis.com/drive/v3";
const UPLOAD_API = "https://www.googleapis.com/upload/drive/v3";

export const BACKUP_FILE_NAME = "fmg-backup.json";

/**
 * The OAuth client this build ships with. It identifies the app to Google and
 * is public by design: it grants nothing on its own, every user still approves
 * access to their own Drive. Users who prefer their own project can enter a
 * different id on the Cloud tab, which takes priority over this one.
 */
export const BUILT_IN_CLIENT_ID =
  "958884397984-oor7jkj2idvt71f4lgoo9l5vlsdh0ogf.apps.googleusercontent.com";

/** Access to this app's own Drive files only. */
export const DRIVE_SCOPE =
  "https://www.googleapis.com/auth/drive.file openid email profile";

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

/**
 * Lists every backup file in the account, newest first. Sorting matters: a
 * failed upload can leave a second file with the same name, and picking an
 * arbitrary one made "last saved" and "cloud copy" disagree.
 */
export const listBackupFiles = async (
  token: string
): Promise<DriveFileInfo[]> => {
  const params = new URLSearchParams({
    q: `name='${BACKUP_FILE_NAME}' and trashed=false`,
    fields: "files(id,modifiedTime,size)",
    orderBy: "modifiedTime desc",
    pageSize: "20",
  });

  const response = await ensureOk(
    await fetch(`${DRIVE_API}/files?${params}`, {
      headers: authHeaders(token),
    }),
    "Drive file lookup"
  );

  const payload = (await response.json()) as { files?: DriveFileInfo[] };
  return payload.files ?? [];
};

/** Finds the newest backup file, or returns null when there is none yet. */
export const findBackupFile = async (
  token: string
): Promise<DriveFileInfo | null> => {
  const files = await listBackupFiles(token);
  return files[0] ?? null;
};

/** Moves a file to the trash. */
export const deleteFile = async (token: string, fileId: string) => {
  await ensureOk(
    await fetch(`${DRIVE_API}/files/${fileId}`, {
      method: "DELETE",
      headers: authHeaders(token),
    }),
    "Drive file delete"
  );
};

/** Creates or replaces the backup file and returns its new metadata. */
export const uploadBackupFile = async (
  token: string,
  content: string
): Promise<DriveFileInfo> => {
  const existing = await findBackupFile(token);

  const metadata = { name: BACKUP_FILE_NAME };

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

  const uploaded = (await response.json()) as DriveFileInfo;

  // Clean up duplicates left by an earlier failed upload, otherwise the app
  // keeps reading one file while writing the other.
  try {
    const all = await listBackupFiles(token);
    for (const file of all) {
      if (file.id !== uploaded.id) {
        await deleteFile(token, file.id);
      }
    }
  } catch (error) {
    logger.debug("Could not remove duplicate backup files.", error);
  }

  return uploaded;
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
