import { useEffect, useRef, useState } from "react";
import { Field, TextArea } from "./fields";
import type { Meeting } from "./meeting";
import { formatMinutes } from "./minutes";
import type { Update } from "./useMeeting";

type CopyState = "idle" | "copied" | "failed";

export function After({ meeting, update }: { meeting: Meeting; update: Update }) {
  const set = (key: keyof Meeting) => (value: string) => update((m) => ({ ...m, [key]: value }));
  const minutes = formatMinutes(meeting);
  const outputRef = useRef<HTMLPreElement>(null);
  const [copyState, setCopyState] = useState<CopyState>("idle");

  // 内容を直したら、コピー済みの表示を消す（古い内容をコピーしたままだと気づけるように）
  useEffect(() => setCopyState("idle"), [minutes]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(minutes);
      setCopyState("copied");
    } catch {
      // Clipboard API が許可されていないブラウザでは、本文を選択して古い方法でコピーする
      if (outputRef.current) window.getSelection()?.selectAllChildren(outputRef.current);
      setCopyState(document.execCommand("copy") ? "copied" : "failed");
    }
  };

  return (
    <main className="after">
      <div className="after-inputs">
        <section className="sheet" aria-labelledby="summary-heading">
          <h2 id="summary-heading">まとめ</h2>
          <TextArea
            label="まとめ"
            hideLabel
            className="summary-field"
            value={meeting.summary}
            onChange={set("summary")}
            placeholder="会議の結論を1〜3文で書く"
          />
        </section>
        <section className="sheet" aria-labelledby="next-heading">
          <h2 id="next-heading">次の会議</h2>
          <div className="double">
            <Field label="日付" type="date" value={meeting.nextDate} onChange={set("nextDate")} />
            <Field label="開始" type="time" value={meeting.nextTime} onChange={set("nextTime")} />
          </div>
          <Field label="場所" value={meeting.nextPlace} onChange={set("nextPlace")} />
          <TextArea
            label="話すこと"
            value={meeting.nextTopics}
            onChange={set("nextTopics")}
            placeholder="「、」か改行で区切る"
          />
        </section>
      </div>
      <section className="sheet" aria-labelledby="minutes-heading">
        <div className="minutes-head">
          <h2 id="minutes-heading">議事録</h2>
          <button type="button" className="primary" onClick={copy}>
            議事録をコピー
          </button>
        </div>
        <p className="copy-status" role="status">
          {copyState === "copied" && "コピーしました"}
          {copyState === "failed" &&
            "コピーできませんでした。選択された文章を、手でコピーしてください"}
        </p>
        <pre ref={outputRef} className="minutes" tabIndex={0} aria-label="議事録の本文">
          {minutes}
        </pre>
      </section>
    </main>
  );
}
