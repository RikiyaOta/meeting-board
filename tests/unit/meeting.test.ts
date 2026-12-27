import { describe, expect, it } from "vitest";
import {
  currentAgenda,
  emptyMeeting,
  filled,
  formatRemaining,
  moveTo,
  normalize,
  parkMemoLine,
  remainingMs,
  removeItem,
  startTimer,
  stopTimer,
  type Meeting,
} from "../../src/meeting";

const MINUTE = 60_000;

function meeting(): Meeting {
  const agenda = (id: string, minutes: string) => ({
    id,
    title: `議題${id}`,
    minutes,
    memo: "",
    elapsedMs: 0,
  });
  return normalize({ ...emptyMeeting(), agendas: [agenda("A", "10"), agenda("B", "5")] });
}

describe("タイマー", () => {
  it("始めると減り、持ち時間を過ぎると負になる", () => {
    const m = startTimer(meeting(), 0);
    expect(remainingMs(m, 0)).toBe(10 * MINUTE);
    expect(remainingMs(m, 10 * MINUTE)).toBe(0);
    expect(remainingMs(m, 11 * MINUTE)).toBe(-MINUTE);
  });

  it("議題を移って戻ると、続きから減る", () => {
    let m = startTimer(meeting(), 0);
    m = moveTo(m, "B", 3 * MINUTE);
    expect(remainingMs(m, 4 * MINUTE)).toBe(4 * MINUTE);
    m = moveTo(m, "A", 4 * MINUTE);
    expect(remainingMs(m, 5 * MINUTE)).toBe(6 * MINUTE);
  });

  it("止めている間は減らず、再開すると続きから減る", () => {
    let m = stopTimer(startTimer(meeting(), 0), 2 * MINUTE);
    expect(remainingMs(m, 60 * MINUTE)).toBe(8 * MINUTE);
    m = startTimer(m, 60 * MINUTE);
    expect(remainingMs(m, 61 * MINUTE)).toBe(7 * MINUTE);
  });

  it("今の議題を消すと次の議題に移り、使った時間は持ち越さない", () => {
    const m = removeItem(startTimer(meeting(), 0), "agendas", "A", 3 * MINUTE);
    expect(currentAgenda(m)?.id).toBe("B");
    expect(remainingMs(m, 3 * MINUTE)).toBe(5 * MINUTE);
  });

  it.each(["", "0", "-1", "abc"])("持ち時間が %j なら、残り時間はない", (minutes) => {
    const m = meeting();
    m.agendas = m.agendas.map((a) => ({ ...a, minutes }));
    expect(remainingMs(m, 0)).toBeNull();
  });

  it.each([
    [10 * MINUTE, "10:00"],
    [59_001, "1:00"],
    [59_000, "0:59"],
    [1, "0:01"],
    [0, "+0:00"],
    [-999, "+0:00"],
    [-72_000, "+1:12"],
    [90 * MINUTE, "90:00"],
  ])("%i ミリ秒は %s と表す", (ms, text) => {
    expect(formatRemaining(ms)).toBe(text);
  });
});

describe("一覧", () => {
  it("最後にいつも空の行が1つある", () => {
    const m = normalize({ ...emptyMeeting(), parked: [{ id: "1", text: "あ" }] });
    expect(m.parked.map((p) => p.text)).toEqual(["あ", ""]);
    expect(normalize(m).parked).toHaveLength(2);
    expect(filled(m.parked)).toHaveLength(1);
  });

  it("メモのカーソルがある行だけが「あとで話す」へ移る", () => {
    const m = meeting();
    m.agendas = m.agendas.map((a) => (a.id === "A" ? { ...a, memo: "1行目\n脱線\n3行目" } : a));
    const moved = parkMemoLine(m, "A", 5);
    expect(currentAgenda(moved)?.memo).toBe("1行目\n3行目");
    expect(filled(moved.parked).map((p) => p.text)).toEqual(["脱線"]);
  });

  it("カーソルの行が空なら、何も移さない", () => {
    const m = meeting();
    m.agendas = m.agendas.map((a) => (a.id === "A" ? { ...a, memo: "1行目\n" } : a));
    expect(parkMemoLine(m, "A", 4)).toBe(m);
  });
});
