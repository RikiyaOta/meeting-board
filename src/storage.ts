import { emptyMeeting, normalize, type Meeting } from "./meeting";

export const STORAGE_KEY = "meeting-board";

const ITEM_FIELDS = {
  agendas: ["id", "title", "minutes", "memo"],
  decisions: ["id", "text", "reason"],
  todos: ["id", "task", "owner", "due"],
  undecided: ["id", "text"],
  parked: ["id", "text"],
} as const;

function isMeeting(value: unknown): value is Meeting {
  if (typeof value !== "object" || value === null) return false;
  const data = value as Record<string, unknown>;
  const scalarsOk = Object.entries(emptyMeeting()).every(([key, initial]) => {
    if (typeof initial === "string") return typeof data[key] === "string";
    if (key === "currentAgendaId") return data[key] === null || typeof data[key] === "string";
    if (key === "runningSince") return data[key] === null || typeof data[key] === "number";
    return true;
  });
  return (
    scalarsOk &&
    Object.entries(ITEM_FIELDS).every(([key, fields]) => {
      const items = data[key];
      return (
        Array.isArray(items) &&
        items.every(
          (item) =>
            typeof item === "object" &&
            item !== null &&
            fields.every((field) => typeof item[field] === "string") &&
            (key !== "agendas" || typeof item.elapsedMs === "number"),
        )
      );
    })
  );
}

export function loadMeeting(): Meeting {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    return isMeeting(data) ? normalize(data) : emptyMeeting();
  } catch {
    return emptyMeeting();
  }
}

/** 保存できたら true。容量不足やプライベートブラウズで失敗することがある */
export function saveMeeting(meeting: Meeting): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(meeting));
    return true;
  } catch {
    return false;
  }
}

export function clearMeeting(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // 保存できない環境では、消すものもない
  }
}
