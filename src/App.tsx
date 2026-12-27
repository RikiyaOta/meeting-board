import { useRef, useState } from "react";
import { After } from "./After";
import { Before } from "./Before";
import { During } from "./During";
import { startTimer, stopTimer } from "./meeting";
import { useMeeting } from "./useMeeting";

const VIEWS = [
  { key: "before", label: "会議前" },
  { key: "during", label: "会議中" },
  { key: "after", label: "終了・議事録" },
] as const;
type View = (typeof VIEWS)[number]["key"];

export function App() {
  const { meeting, saved, update, clear } = useMeeting();
  // 会議の途中で読み込み直しても、会議中の画面に戻る
  const [view, setView] = useState<View>(meeting.runningSince === null ? "before" : "during");
  const clearDialog = useRef<HTMLDialogElement>(null);

  const show = (next: View) => {
    setView(next);
    window.scrollTo(0, 0);
  };

  return (
    <>
      <header className="top">
        <h1>{meeting.title.trim() || "meeting-board"}</h1>
        <nav aria-label="画面">
          {VIEWS.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              aria-current={view === key ? "page" : undefined}
              onClick={() => show(key)}
            >
              {label}
            </button>
          ))}
        </nav>
        <button type="button" className="clear" onClick={() => clearDialog.current?.showModal()}>
          全消去
        </button>
      </header>

      {!saved && (
        <p className="alert" role="alert">
          ブラウザに保存できませんでした。このページを閉じると、入力した内容が消えます。
        </p>
      )}

      {view === "before" && (
        <Before
          meeting={meeting}
          update={update}
          onStart={() => {
            update((m) => startTimer(m, Date.now()));
            show("during");
          }}
        />
      )}
      {view === "during" && (
        <During
          meeting={meeting}
          update={update}
          onEnd={() => {
            update((m) => stopTimer(m, Date.now()));
            show("after");
          }}
        />
      )}
      {view === "after" && <After meeting={meeting} update={update} />}

      <footer>入力した内容は、このブラウザの中だけに保存されます。外部には送りません。</footer>

      <dialog ref={clearDialog} aria-labelledby="clear-heading">
        <h2 id="clear-heading">すべて消しますか？</h2>
        <p>会議の情報、メモ、議事録がすべて消えます。元には戻せません。</p>
        <div className="dialog-buttons">
          <button
            type="button"
            className="secondary"
            autoFocus
            onClick={() => clearDialog.current?.close()}
          >
            やめる
          </button>
          <button
            type="button"
            className="danger"
            onClick={() => {
              clear();
              clearDialog.current?.close();
              show("before");
            }}
          >
            すべて消す
          </button>
        </div>
      </dialog>
    </>
  );
}
