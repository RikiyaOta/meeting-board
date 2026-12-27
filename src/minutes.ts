import { filled, type Meeting } from "./meeting";

const UNKNOWN = "（未確認）";
const NONE = "なし";
const WEEKDAYS = "日月火水木金土";

/** 1行にまとめる。改行や、行頭の # で、議事録の見出しや箇条書きが崩れないようにする */
function oneLine(value: string): string {
  return value
    .trim()
    .replace(/\s*[\r\n\u2028\u2029]+\s*/g, " ")
    .replace(/^(#{1,6})(?=\s|$)/, "\\$1");
}

function orUnknown(value: string): string {
  return oneLine(value) || UNKNOWN;
}

/** 表のセル。| の直前の \ も重ねておかないと、| のエスケープが打ち消される */
function cell(value: string): string {
  return orUnknown(value).replace(/(\\*)\|/g, "$1$1\\|");
}

/** 「、」「,」改行のどれで区切っても「、」にそろえる */
function joinList(value: string): string {
  return value
    .split(/[、,，\r\n]+/)
    .map(oneLine)
    .filter(Boolean)
    .join("、");
}

function parseDate(value: string) {
  const match = /^(\d{4,})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [, year = "", month = "", day = ""] = match;
  const weekday = WEEKDAYS[new Date(`${value}T00:00:00Z`).getUTCDay()];
  return weekday ? { year, month, day, weekday } : null;
}

function longDate(value: string): string {
  const d = parseDate(value);
  return d ? `${d.year}/${d.month}/${d.day}（${d.weekday}）` : UNKNOWN;
}

function shortDate(value: string): string {
  const d = parseDate(value);
  return d ? `${Number(d.month)}/${Number(d.day)}（${d.weekday}）` : UNKNOWN;
}

function meetingDateTime({ date, startTime, endTime }: Meeting): string {
  if (!startTime && !endTime) return date ? `${longDate(date)}${UNKNOWN}` : UNKNOWN;
  return `${longDate(date)}${startTime || UNKNOWN}〜${endTime || UNKNOWN}`;
}

function nextDateTime({ nextDate, nextTime }: Meeting): string {
  if (!nextTime) return nextDate ? `${longDate(nextDate)}${UNKNOWN}` : UNKNOWN;
  return `${longDate(nextDate)}${nextTime}〜`;
}

function bullets(lines: string[]): string {
  return lines.length ? lines.map((line) => `- ${line}`).join("\n") : NONE;
}

function memoLines(memo: string): string[] {
  return memo
    .split(/[\r\n]+/)
    .map((line) => oneLine(line.trim().replace(/^(?:[-*]\s+|・\s*)/, "")))
    .filter(Boolean);
}

/** 議事録（Markdown）を作る。見出しの名前と順番は変えない */
export function formatMinutes(meeting: Meeting): string {
  const agendas = filled(meeting.agendas);
  const todos = filled(meeting.todos);
  const decisions = filled(meeting.decisions).map(({ text, reason }) =>
    reason.trim() ? `${orUnknown(text)}（理由：${oneLine(reason)}）` : orUnknown(text),
  );
  const carriedOver = [...filled(meeting.undecided), ...filled(meeting.parked)].map(({ text }) =>
    oneLine(text),
  );

  const sections = [
    `# ${orUnknown(meeting.title)} 議事録`,
    bullets([
      `**日時**：${meetingDateTime(meeting)}`,
      `**場所**：${orUnknown(meeting.place)}`,
      `**参加者**：${joinList(meeting.attendees) || UNKNOWN}`,
      `**欠席者**：${joinList(meeting.absentees) || NONE}`,
      `**進行**：${orUnknown(meeting.facilitator)}`,
      `**書記**：${orUnknown(meeting.scribe)}`,
    ]),
    "## まとめ",
    orUnknown(meeting.summary),
    "## 議題",
    agendas.map((a, i) => `${i + 1}. ${orUnknown(a.title)}`).join("\n") || NONE,
    "## 決まったこと",
    bullets(decisions),
    "## TODO",
    todos.length
      ? [
          "| やること | 担当者 | しめきり |",
          "| --- | --- | --- |",
          ...todos.map((t) => `| ${cell(t.task)} | ${cell(t.owner)} | ${shortDate(t.due)} |`),
        ].join("\n")
      : NONE,
    "## 決まらなかったこと・次回に持ちこすこと",
    bullets(carriedOver),
    "## 次の会議",
    bullets([
      `**日時**：${nextDateTime(meeting)}`,
      `**場所**：${orUnknown(meeting.nextPlace)}`,
      `**話すこと**：${joinList(meeting.nextTopics) || UNKNOWN}`,
    ]),
    "## 話し合った内容",
    ...(agendas.length
      ? agendas.flatMap((a, i) => [
          `### ${i + 1}. ${orUnknown(a.title)}`,
          bullets(memoLines(a.memo)),
        ])
      : [NONE]),
  ];
  return `${sections.join("\n\n")}\n`;
}
