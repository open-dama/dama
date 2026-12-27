import type { BoardCell, GamePayload } from "@/types/game";
import { describe, expect, it } from "vitest";
import { mergeRemoteBoardState } from "./gameBoardStateMerge";

function cell(p: 1 | 2): BoardCell {
  return { p, k: false };
}

function board(): BoardCell[][] {
  const empty = (): BoardCell => null;
  const grid: BoardCell[][] = Array.from({ length: 8 }, () => Array.from({ length: 8 }, empty));
  grid[5][0] = cell(1);
  grid[2][1] = cell(2);
  return grid;
}

function baseGame(over: Partial<GamePayload>): GamePayload {
  return {
    id: "g1",
    variant: "international",
    mode: "ai",
    size: 8,
    board: board(),
    turn: 1,
    must_continue: null,
    move_count: 2,
    halfmove_clock: 0,
    draw: false,
    draw_reason: null,
    move_history: [],
    legal_moves: [],
    outcome: null,
    ai_player: 2,
    ai_search_depth: 1,
    ...over,
  };
}

describe("mergeRemoteBoardState stop", () => {
  it("keeps an unplayed abort on a same-ply stop payload", () => {
    const previous = baseGame({ move_count: 0, aborted: false, end_reason: undefined });
    const incoming = baseGame({
      move_count: 0,
      aborted: true,
      end_reason: "abort",
    });
    const merged = mergeRemoteBoardState(previous, incoming);
    expect(merged.aborted).toBe(true);
    expect(merged.end_reason).toBe("abort");
    expect(merged.board).toBe(previous.board);
  });
});
