export type Listening = {
  onText: (text: string, final: boolean) => void;
  onEnd: (problem?: string) => void;
};
