export interface IPuzDimensions {
  width: number;
  height: number;
}

export interface IPuzCell {
  cell?: number;
  style?: {
    shapebg?: string;
  };
  value?: string;
}

export type IPuzGrid = (IPuzCell | string | number | null)[][];

export interface IPuzClue {
  number: number;
  clue: string;
  answer?: string;
  format?: string;
}

export interface IPuzClues {
  Across: [number, string][];
  Down: [number, string][];
}

export interface IPuzMetadata {
  title?: string;
  author?: string;
  editor?: string;
  copyright?: string;
  publisher?: string;
  date?: string;
  notes?: string;
}

export interface IPuzPuzzle {
  version: string;
  kind: string[];
  dimensions: IPuzDimensions;
  puzzle: IPuzGrid;
  /**
   * Optional so an embedder can render the board before it holds the clues.
   *
   * `puzzle` alone is enough to draw the grid — shape and numbering — which
   * lets a host show the real board behind a splash screen while it fetches
   * the part that makes the puzzle solvable. The solver treats a missing
   * `clues` as an empty clue list rather than an error.
   */
  clues?: IPuzClues;
  solution?: (string | null)[][];
  metadata?: IPuzMetadata;
}
