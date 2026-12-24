export type Strap = { id: string; name: string };
export const strapsAvailable = false;

export async function findStraps(_found: (strap: Strap) => void, _failed: (why: string) => void): Promise<() => void> {
  return () => {};
}

export async function listenToStrap(_id: string, _beat: (bpm: number) => void, _lost: () => void): Promise<() => void> {
  return () => {};
}
