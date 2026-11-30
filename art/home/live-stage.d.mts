export interface ClubStage {
  show(mode: 'closed' | 'opening' | 'inside', progress: number, station: number): void;
  cue(active: boolean): void;
  react(index: number): void;
  dispose(): void;
}
export function mountClub(
  canvas: HTMLCanvasElement,
  asset: (path: string) => string,
  select: (index: number) => void,
  failure: () => void,
): Promise<ClubStage>;
