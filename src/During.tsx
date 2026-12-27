import { useEffect, useRef, useState } from "react";
import { Field, Rows, TextArea } from "./fields";
import {
  currentAgenda,
  filled,
  formatRemaining,
  moveTo,
  parkMemoLine,
  remainingMs,
  startTimer,
  type Meeting,
} from "./meeting";
import type { Update } from "./useMeeting";

const PANELS = [
  { key: "memo", tab: "メモ" },
  { key: "decisions", tab: "決定" },
  { key: "todos", tab: "TODO" },
  { key: "undecided", tab: "未決" },
  { key: "parked", tab: "あとで" },
] as const;
type Panel = (typeof PANELS)[number]["key"];

interface Props {
  meeting: Meeting;
  update: Update;
  onEnd: () => void;
}

export function During({ meeting, update, onEnd }: Props) {
  const running = meeting.runningSince !== null;
  const [now, setNow] = useState(Date.now);
  const [panel, setPanel] = useState<Panel>("memo");
  const memoRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setNow(Date.now());
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [running, meeting.runningSince]);

  const agendas = filled(meeting.agendas);
  const current = currentAgenda(meeting);
  const index = agendas.findIndex((a) => a.id === current?.id);
  const previous = agendas[index - 1];
  const next = agendas[index + 1];
  const remaining = remainingMs(meeting, now);
  const timeUp = remaining !== null && remaining <= 0;
  const started = running || agendas.some((a) => a.elapsedMs > 0);

  const panelClass = (key: Panel) => `sheet panel ${key}${panel === key ? " chosen" : ""}`;

  return (
    <main className="during">
      <section className={timeUp ? "board time-up" : "board"} aria-label="今の議題">
        <div className="board-topic">
          <p className="board-count">
            {current ? `議題 ${index + 1} / ${agendas.length}` : "議題"}
            {next && <span className="board-next">次：{next.title || "（議題名なし）"}</span>}
          </p>
          <h2>{current ? current.title || "（議題名なし）" : "議題がまだありません"}</h2>
        </div>
        <div className="board-time">
          <p className="board-label" role="status">
            {timeUp ? "時間です" : remaining === null ? "" : "残り"}
          </p>
          <p
            className={remaining === null ? "board-clock untimed" : "board-clock"}
            role="timer"
            aria-label="残り時間"
          >
            {remaining === null ? "持ち時間なし" : formatRemaining(remaining)}
          </p>
        </div>
        <div className="board-buttons">
          <button
            type="button"
            disabled={!previous}
            onClick={() => previous && update((m) => moveTo(m, previous.id, Date.now()))}
          >
            前の議題
          </button>
          <button
            type="button"
            disabled={!next}
            onClick={() => next && update((m) => moveTo(m, next.id, Date.now()))}
          >
            次の議題
          </button>
          {running ? (
            <button type="button" onClick={onEnd}>
              会議を終える
            </button>
          ) : (
            <button type="button" onClick={() => update((m) => startTimer(m, Date.now()))}>
              {started ? "会議を再開する" : "会議を始める"}
            </button>
          )}
        </div>
      </section>

      <div className="panel-tabs" role="group" aria-label="書き込む欄">
        {PANELS.map(({ key, tab }) => (
          <button
            key={key}
            type="button"
            aria-pressed={panel === key}
            onClick={() => setPanel(key)}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="panels">
        <section className={panelClass("memo")} aria-labelledby="memo-heading">
          <h3 id="memo-heading">話し合った内容</h3>
          {current ? (
            <>
              <TextArea
                key={current.id}
                label={`「${current.title || "議題名なし"}」のメモ`}
                hideLabel
                className="memo-field"
                inputRef={memoRef}
                value={current.memo}
                placeholder="1行に1つずつ書く"
                onChange={(memo) =>
                  update((m) => ({
                    ...m,
                    agendas: m.agendas.map((a) => (a.id === current.id ? { ...a, memo } : a)),
                  }))
                }
              />
              <button
                type="button"
                className="secondary"
                disabled={!current.memo.trim()}
                onClick={() => {
                  const cursor = memoRef.current?.selectionStart ?? current.memo.length;
                  update((m) => parkMemoLine(m, current.id, cursor));
                }}
              >
                カーソルの行を「あとで話す」へ移す
              </button>
            </>
          ) : (
            <p className="hint">「会議前」で議題を入力すると、ここにメモを書けます。</p>
          )}
        </section>

        <section className={panelClass("decisions")} aria-labelledby="decisions-heading">
          <h3 id="decisions-heading">決まったこと</h3>
          <Rows listKey="decisions" name="決まったこと" meeting={meeting} update={update}>
            {(item, set) => (
              <>
                <TextArea
                  label="決まったこと"
                  hideLabel
                  enterToNext
                  value={item.text}
                  placeholder="決まったことを書く"
                  onChange={(text) => set({ text })}
                />
                <TextArea
                  label="理由（なくてもよい）"
                  hideLabel
                  enterToNext
                  className="sub"
                  value={item.reason}
                  placeholder="理由（なくてもよい）"
                  onChange={(reason) => set({ reason })}
                />
              </>
            )}
          </Rows>
        </section>

        <section className={panelClass("todos")} aria-labelledby="todos-heading">
          <h3 id="todos-heading">TODO</h3>
          <Rows listKey="todos" name="TODO" meeting={meeting} update={update}>
            {(item, set) => (
              <>
                <TextArea
                  label="やること"
                  hideLabel
                  enterToNext
                  value={item.task}
                  placeholder="やることを書く"
                  onChange={(task) => set({ task })}
                />
                <div className="todo-sub">
                  <Field label="担当者" value={item.owner} onChange={(owner) => set({ owner })} />
                  <Field
                    label="しめきり"
                    type="date"
                    value={item.due}
                    onChange={(due) => set({ due })}
                  />
                </div>
              </>
            )}
          </Rows>
        </section>

        <section className={panelClass("undecided")} aria-labelledby="undecided-heading">
          <h3 id="undecided-heading">決まらなかったこと</h3>
          <Rows listKey="undecided" name="決まらなかったこと" meeting={meeting} update={update}>
            {(item, set) => (
              <TextArea
                label="決まらなかったこと"
                hideLabel
                enterToNext
                value={item.text}
                placeholder="決まらなかったことを書く"
                onChange={(text) => set({ text })}
              />
            )}
          </Rows>
        </section>

        <section className={panelClass("parked")} aria-labelledby="parked-heading">
          <h3 id="parked-heading">あとで話す</h3>
          <Rows listKey="parked" name="話題" meeting={meeting} update={update}>
            {(item, set) => (
              <TextArea
                label="あとで話すこと"
                hideLabel
                enterToNext
                value={item.text}
                placeholder="脱線した話題を書く"
                onChange={(text) => set({ text })}
              />
            )}
          </Rows>
          <p className="hint">話し終えたら × で消す。残った話題は議事録に載ります。</p>
        </section>
      </div>
    </main>
  );
}
