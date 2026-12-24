// Components
export {
  default as CrosswordSolver,
  type CrosswordSolverProps,
} from "./components/CrosswordSolver";
export {
  default as CrosswordGrid,
  type CrosswordGridProps,
} from "./components/CrosswordGrid";
export { default as ClueList, type ClueListProps } from "./components/ClueList";
export {
  default as VirtualKeyboard,
  type VirtualKeyboardProps,
} from "./components/VirtualKeyboard";

// Headless solving engine
export {
  useCrossword,
  type UseCrosswordOptions,
  type CrosswordController,
} from "./hooks/useCrossword";
export {
  solverReducer,
  initialState,
  keyToAction,
  activeWord,
  crossingWord,
  type SolverState,
  type SolverAction,
  type Arrow,
} from "./core/solver";
export {
  buildBoard,
  parseIpuz,
  findWord,
  type Board,
  type Word,
  type Cell,
  type Direction,
  type ClueMap,
  type ParsedPuzzle,
} from "./core/board";

// ipuz types
export type * from "./types/ipuz";
