export interface Agenda {
  id: string;
  title: string;
  /** 持ち時間（分）。入力欄の値をそのまま持つ */
  minutes: string;
  memo: string;
  /** これまでに使った時間（ミリ秒）。いま進行中の分は含まない */
  elapsedMs: number;
}

export interface Decision {
  id: string;
  text: string;
  reason: string;
}

export interface Todo {
  id: string;
  task: string;
  owner: string;
  /** YYYY-MM-DD */
  due: string;
}

export interface Topic {
  id: string;
  text: string;
}

export interface Meeting {
  title: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM */
  startTime: string;
  endTime: string;
  place: string;
  attendees: string;
  absentees: string;
  facilitator: string;
  scribe: string;
  agendas: Agenda[];
  decisions: Decision[];
  todos: Todo[];
  undecided: Topic[];
  /** あとで話す */
  parked: Topic[];
  summary: string;
  nextDate: string;
  nextTime: string;
  nextPlace: string;
  nextTopics: string;
  currentAgendaId: string | null;
  /** 今の議題のタイマーを動かし始めた時刻。止まっているときは null */
  runningSince: number | null;
}

export type ListKey = "agendas" | "decisions" | "todos" | "undecided" | "parked";

let sequence = 0;
/** 1つのブラウザの中で重ならなければよい */
function newId(): string {
  sequence += 1;
  return `${Date.now().toString(36)}-${sequence}-${Math.random().toString(36).slice(2, 8)}`;
}

const blankItems: { [K in ListKey]: () => Meeting[K][number] } = {
  agendas: () => ({ id: newId(), title: "", minutes: "", memo: "", elapsedMs: 0 }),
  decisions: () => ({ id: newId(), text: "", reason: "" }),
  todos: () => ({ id: newId(), task: "", owner: "", due: "" }),
  undecided: () => ({ id: newId(), text: "" }),
  parked: () => ({ id: newId(), text: "" }),
};

/** 何も入力されていない行。画面には入力欄として出すが、議事録には出さない */
export function isBlank(item: Agenda | Decision | Todo | Topic): boolean {
  return Object.entries(item).every(
    ([key, value]) => key === "id" || value === 0 || (typeof value === "string" && !value.trim()),
  );
}

export function filled<T extends Agenda | Decision | Todo | Topic>(items: T[]): T[] {
  return items.filter((item) => !isBlank(item));
}

/** どの一覧も、最後に空の行を1つ持つようにする。追加ボタンを押さずに、すぐ書き込めるようにするため */
export function normalize(meeting: Meeting): Meeting {
  const next = { ...meeting };
  const withBlankRow = <K extends ListKey>(key: K) => {
    const items = next[key] as Meeting[K][number][];
    const last = items[items.length - 1];
    if (!last || !isBlank(last)) {
      next[key] = [...items, blankItems[key]()] as Meeting[K];
    }
  };
  withBlankRow("agendas");
  withBlankRow("decisions");
  withBlankRow("todos");
  withBlankRow("undecided");
  withBlankRow("parked");
  return next;
}

export function emptyMeeting(): Meeting {
  return normalize({
    title: "",
    date: "",
    startTime: "",
    endTime: "",
    place: "",
    attendees: "",
    absentees: "",
    facilitator: "",
    scribe: "",
    agendas: [],
    decisions: [],
    todos: [],
    undecided: [],
    parked: [],
    summary: "",
    nextDate: "",
    nextTime: "",
    nextPlace: "",
    nextTopics: "",
    currentAgendaId: null,
    runningSince: null,
  });
}

/** 今の議題。選んだ議題がなくなっていたら、最初の議題にする */
export function currentAgenda(meeting: Meeting): Agenda | undefined {
  const agendas = filled(meeting.agendas);
  return agendas.find((a) => a.id === meeting.currentAgendaId) ?? agendas[0];
}

/** 進行中の時間を今の議題に足し込んで、タイマーを止める */
export function stopTimer(meeting: Meeting, now: number): Meeting {
  if (meeting.runningSince === null) return meeting;
  const current = currentAgenda(meeting);
  const spent = Math.max(0, now - meeting.runningSince);
  return {
    ...meeting,
    runningSince: null,
    agendas: meeting.agendas.map((a) =>
      a.id === current?.id ? { ...a, elapsedMs: a.elapsedMs + spent } : a,
    ),
  };
}

export function startTimer(meeting: Meeting, now: number): Meeting {
  if (meeting.runningSince !== null) return meeting;
  return { ...meeting, currentAgendaId: currentAgenda(meeting)?.id ?? null, runningSince: now };
}

/** 別の議題へ移る。それぞれの議題が使った時間は残す */
export function moveTo(meeting: Meeting, agendaId: string, now: number): Meeting {
  if (currentAgenda(meeting)?.id === agendaId) return meeting;
  const running = meeting.runningSince !== null;
  const stopped = { ...stopTimer(meeting, now), currentAgendaId: agendaId };
  return running ? startTimer(stopped, now) : stopped;
}

export function removeItem(meeting: Meeting, key: ListKey, id: string, now: number): Meeting {
  const without = (m: Meeting): Meeting => ({
    ...m,
    [key]: (m[key] as { id: string }[]).filter((item) => item.id !== id),
  });
  if (key !== "agendas" || currentAgenda(meeting)?.id !== id) return without(meeting);

  // 今の議題を消すときは、消した議題の時間を次の議題に持ち越さない
  const running = meeting.runningSince !== null;
  const agendas = filled(meeting.agendas);
  const index = agendas.findIndex((a) => a.id === id);
  const neighbor = agendas[index + 1] ?? agendas[index - 1];
  const next = {
    ...without(stopTimer(meeting, now)),
    currentAgendaId: neighbor?.id ?? null,
  };
  return running && neighbor ? startTimer(next, now) : next;
}

/** 残り時間（ミリ秒）。過ぎたら負になる。持ち時間がなければ null */
export function remainingMs(meeting: Meeting, now: number): number | null {
  const agenda = currentAgenda(meeting);
  const minutes = Number(agenda?.minutes);
  if (!agenda?.minutes || !Number.isFinite(minutes) || minutes <= 0) return null;
  const running = meeting.runningSince === null ? 0 : Math.max(0, now - meeting.runningSince);
  return minutes * 60_000 - agenda.elapsedMs - running;
}

/** 残り時間は「10:00」、過ぎた時間は「+0:12」と表す */
export function formatRemaining(ms: number): string {
  const seconds = ms > 0 ? Math.ceil(ms / 1000) : Math.floor(-ms / 1000);
  const text = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return ms > 0 ? text : `+${text}`;
}

/** メモのうち、カーソルがある行を「あとで話す」へ移す */
export function parkMemoLine(meeting: Meeting, agendaId: string, cursor: number): Meeting {
  const agenda = meeting.agendas.find((a) => a.id === agendaId);
  if (!agenda) return meeting;
  const lines = agenda.memo.split("\n");
  const index = agenda.memo.slice(0, cursor).split("\n").length - 1;
  const text = lines[index]?.trim();
  if (!text) return meeting;
  const memo = lines.filter((_, i) => i !== index).join("\n");
  return {
    ...meeting,
    agendas: meeting.agendas.map((a) => (a.id === agendaId ? { ...a, memo } : a)),
    parked: [...filled(meeting.parked), { id: newId(), text }],
  };
}
