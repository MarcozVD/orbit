import { createContext, useContext } from "react";
import type { Item } from "@orbit/shared";
import type { ModuleKey, PanelParams } from "./sections.ts";

export interface NewItemDefaults {
  spaceId?: string | null;
  projectId?: string | null;
}

/** What every module can ask of the board: the shared selection and "open this elsewhere". */
export interface BoardApi {
  /** Item chosen in any module; every module marks it (T19 §4). */
  selectedId: string | null;
  select: (id: string | null) => void;
  /** Click on an item: selects it and makes sure a Detail module shows it. Without an item, opens the new-item form. */
  openItem: (item: Item | null, defaults?: NewItemDefaults) => void;
  /** Focus the module if it is open, otherwise add it. */
  openModule: (module: ModuleKey, params?: Partial<PanelParams>) => void;
  /** Agents: question to bring into view when the section opens from a notification (T22). */
  focusQuestionId?: string;
}

export const BoardContext = createContext<BoardApi | null>(null);

export function useBoard(): BoardApi {
  const value = useContext(BoardContext);
  if (!value) throw new Error("useBoard must be used inside <Board>");
  return value;
}
