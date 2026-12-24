export async function shareText(name: string, text: string, mimeType: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: mimeType }));
  link.download = name;
  link.click();
}
export async function keepSafetyCopy(text: string) {
  localStorage.setItem('before-last-restore', text);
}
export async function lastSafetyCopy(): Promise<string | null> {
  return localStorage.getItem('before-last-restore');
}
export function pickText(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.onchange = () => input.files?.[0]?.text().then(resolve) ?? resolve(null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}
