// Text typed into a field but not handed over yet. Tapping a button on iPhone leaves the keyboard up and the field
// focused, so anything waiting is handed over first: on every touch, when the app goes away, and when a field goes.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const waiting = new Set<() => void>();

/** Hands over whatever has been typed so far. The fields stay open. */
export function flushDrafts() {
  waiting.forEach((flush) => flush());
}

type Draft = { text: string; dirty: boolean; sent: string | null };

/**
 * Holds what is being typed apart from the stored value. `same` says whether two texts mean the same, so a tidied
 * value coming back does not replace the text under the cursor.
 */
export function useDraft(value: string, commit: (text: string) => void, same: (a: string, b: string) => boolean) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [seen, setSeen] = useState(value);
  const latest = useRef<Draft | null>(null);
  const send = useRef(commit);

  // A button changed the value while the field was open, such as + after typing.
  if (value !== seen) {
    setSeen(value);
    if (draft && !draft.dirty && !(draft.sent !== null && same(draft.sent, value)))
      setDraft({ text: value, dirty: false, sent: null });
  }
  useLayoutEffect(() => {
    latest.current = draft;
    send.current = commit;
  });

  const put = (next: Draft | null) => {
    latest.current = next;
    setDraft(next);
  };
  const flush = () => {
    const now = latest.current;
    if (!now?.dirty) return;
    put({ ...now, dirty: false, sent: now.text });
    send.current(now.text);
  };
  const flushNow = useRef(flush);
  useLayoutEffect(() => {
    flushNow.current = flush;
  });
  useEffect(() => {
    const mine = () => flushNow.current();
    waiting.add(mine);
    return () => {
      waiting.delete(mine);
      mine();
    };
  }, []);

  return {
    /** What to show, or null when the field is closed. */
    text: draft?.text ?? null,
    open: () => put({ text: value, dirty: false, sent: null }),
    type: (text: string) => put({ text, dirty: true, sent: null }),
    close: () => {
      flush();
      put(null);
    },
  };
}
