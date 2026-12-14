import {
  CharacterReadError,
  type CharacterSource,
} from "../features/character-sheet";
import { fetchCharacter, InvalidResponse } from "./api/character";

export const characterAdapter: CharacterSource = {
  async read(signal) {
    const dto = await fetchCharacter(signal).catch((error: unknown) => {
      if (signal.aborted) throw error;
      throw new CharacterReadError(
        error instanceof InvalidResponse ? "contract" : "unavailable",
      );
    });
    if (!dto) throw new CharacterReadError("missing");
    return { name: dto.name, level: dto.level };
  },
};
