// Writing, sharing and picking files.
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export async function shareText(name: string, text: string, mimeType: string) {
  const file = new File(Paths.cache, name);
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType });
}

/** Kept in app storage, so a restore can be undone by hand. */
export async function keepSafetyCopy(text: string) {
  await new File(Paths.document, 'before-last-restore.json').write(text);
}

export async function pickText(): Promise<string | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'public.json', 'text/csv', '*/*'],
    copyToCacheDirectory: true,
  });
  if (result.canceled) return null;
  return new File(result.assets[0].uri).text();
}
