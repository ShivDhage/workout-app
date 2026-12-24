// Writing, sharing and picking files.
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export async function shareText(name: string, text: string, mimeType: string) {
  const file = new File(Paths.cache, name);
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType });
}

// Names sort by time. The first version of the app kept a single 'before-last-restore'.
const COPY = /^before-(last-restore|restore-[\d-]+)\.json$/;
const KEPT = 3;
const copies = () =>
  Paths.document
    .list()
    .filter((f): f is File => f instanceof File && COPY.test(f.name))
    .sort((a, b) => a.name.localeCompare(b.name));

/** Kept in app storage, so a restore can be undone. The last few stay, in case of two restores in a row. */
export async function keepSafetyCopy(text: string) {
  await new File(Paths.document, `before-restore-${Date.now()}.json`).write(text);
  for (const old of copies().slice(0, -KEPT)) old.delete();
}

/** What was in the app before the last restore. */
export async function lastSafetyCopy(): Promise<string | null> {
  return (await copies().at(-1)?.text()) ?? null;
}

export async function pickText(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'public.json', 'text/csv', '*/*'],
    copyToCacheDirectory: true,
  });
  if (result.canceled) return null;
  return new File(result.assets[0].uri).text();
}
