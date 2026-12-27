import { Field, Rows, TextArea } from "./fields";
import type { Meeting } from "./meeting";
import type { Update } from "./useMeeting";

interface Props {
  meeting: Meeting;
  update: Update;
  onStart: () => void;
}

export function Before({ meeting, update, onStart }: Props) {
  const set = (key: keyof Meeting) => (value: string) => update((m) => ({ ...m, [key]: value }));

  return (
    <main className="before">
      <section className="sheet" aria-labelledby="info-heading">
        <h2 id="info-heading">会議の情報</h2>
        <Field label="会議名" value={meeting.title} onChange={set("title")} />
        <div className="triple">
          <Field label="日付" type="date" value={meeting.date} onChange={set("date")} />
          <Field label="開始" type="time" value={meeting.startTime} onChange={set("startTime")} />
          <Field label="終了" type="time" value={meeting.endTime} onChange={set("endTime")} />
        </div>
        <Field
          label="場所"
          value={meeting.place}
          onChange={set("place")}
          placeholder="会議室の名前、またはオンライン"
        />
        <TextArea
          label="参加者"
          value={meeting.attendees}
          onChange={set("attendees")}
          placeholder="「、」か改行で区切る"
        />
        <TextArea
          label="欠席者"
          value={meeting.absentees}
          onChange={set("absentees")}
          placeholder="いなければ空のまま"
        />
        <div className="double">
          <Field label="進行" value={meeting.facilitator} onChange={set("facilitator")} />
          <Field label="書記" value={meeting.scribe} onChange={set("scribe")} />
        </div>
      </section>

      <section className="sheet" aria-labelledby="agenda-heading">
        <h2 id="agenda-heading">議題と持ち時間</h2>
        <Rows listKey="agendas" name="議題" meeting={meeting} update={update}>
          {(agenda, setAgenda) => (
            <div className="agenda-row">
              <TextArea
                label="議題"
                hideLabel
                enterToNext
                value={agenda.title}
                placeholder="議題を書く"
                onChange={(title) => setAgenda({ title })}
              />
              <div className="minutes-field">
                <Field
                  label="持ち時間（分）"
                  type="number"
                  value={agenda.minutes}
                  onChange={(minutes) => setAgenda({ minutes })}
                />
                <span aria-hidden="true">分</span>
              </div>
            </div>
          )}
        </Rows>
        <button type="button" className="primary" onClick={onStart}>
          {meeting.runningSince === null ? "会議を始める" : "会議中の画面へ"}
        </button>
      </section>
    </main>
  );
}
