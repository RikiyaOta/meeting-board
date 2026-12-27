import { marked, type Tokens } from "marked";
import { describe, expect, it } from "vitest";
import { emptyMeeting, type Meeting } from "../../src/meeting";
import { formatMinutes } from "../../src/minutes";

const meetingWith = (patch: Partial<Meeting>): Meeting => ({ ...emptyMeeting(), ...patch });
const todo = (task: string, owner = "", due = "") => ({ id: "t", task, owner, due });
const topic = (text: string) => ({ id: text, text });
const agenda = (title: string, memo = "") => ({
  id: title,
  title,
  memo,
  minutes: "10",
  elapsedMs: 0,
});

/** 見出し「## name」の下にある文章を取り出す */
function section(markdown: string, name: string): string {
  const body = markdown.split(`\n## ${name}\n\n`)[1];
  if (body === undefined) throw new Error(`見出しがない: ${name}`);
  return (body.split("\n## ")[0] ?? "").trim();
}

function table(markdown: string): Tokens.Table {
  const found = marked.lexer(markdown).filter((t) => t.type === "table");
  expect(found).toHaveLength(1);
  return found[0] as Tokens.Table;
}

describe("議事録の形式", () => {
  it("すべて入力すると、決めた形式どおりに出る", () => {
    const meeting = meetingWith({
      title: "定例会議",
      date: "2026-04-06",
      startTime: "10:00",
      endTime: "11:00",
      place: "会議室A",
      attendees: "参加者A、参加者B",
      absentees: "参加者C",
      facilitator: "参加者A",
      scribe: "参加者B",
      summary: "案1で進める。来週までに準備する。",
      agendas: [agenda("進め方", "案1と案2を比べた\n案1の方が早い"), agenda("日程", "来週がよい")],
      decisions: [
        { id: "1", text: "案1で進める", reason: "早く始められる" },
        { id: "2", text: "毎週集まる", reason: "" },
      ],
      todos: [
        todo("資料を作る", "参加者A", "2026-04-10"),
        todo("部屋を予約する", "参加者B", "2026-12-01"),
      ],
      undecided: [topic("予算")],
      parked: [topic("ロゴの色")],
      nextDate: "2026-04-13",
      nextTime: "10:00",
      nextPlace: "オンライン",
      nextTopics: "予算、進み具合",
    });

    expect(formatMinutes(meeting)).toBe(`# 定例会議 議事録

- **日時**：2026/04/06（月）10:00〜11:00
- **場所**：会議室A
- **参加者**：参加者A、参加者B
- **欠席者**：参加者C
- **進行**：参加者A
- **書記**：参加者B

## まとめ

案1で進める。来週までに準備する。

## 議題

1. 進め方
2. 日程

## 決まったこと

- 案1で進める（理由：早く始められる）
- 毎週集まる

## TODO

| やること | 担当者 | しめきり |
| --- | --- | --- |
| 資料を作る | 参加者A | 4/10（金） |
| 部屋を予約する | 参加者B | 12/1（火） |

## 決まらなかったこと・次回に持ちこすこと

- 予算
- ロゴの色

## 次の会議

- **日時**：2026/04/13（月）10:00〜
- **場所**：オンライン
- **話すこと**：予算、進み具合

## 話し合った内容

### 1. 進め方

- 案1と案2を比べた
- 案1の方が早い

### 2. 日程

- 来週がよい
`);
  });

  it("何も入力しなくても見出しは消えず、「なし」か「（未確認）」になる", () => {
    expect(formatMinutes(emptyMeeting())).toBe(`# （未確認） 議事録

- **日時**：（未確認）
- **場所**：（未確認）
- **参加者**：（未確認）
- **欠席者**：なし
- **進行**：（未確認）
- **書記**：（未確認）

## まとめ

（未確認）

## 議題

なし

## 決まったこと

なし

## TODO

なし

## 決まらなかったこと・次回に持ちこすこと

なし

## 次の会議

- **日時**：（未確認）
- **場所**：（未確認）
- **話すこと**：（未確認）

## 話し合った内容

なし
`);
  });

  it("メモのない議題は「なし」になる", () => {
    const result = formatMinutes(
      meetingWith({ agendas: [agenda("進め方"), agenda("日程", "あ")] }),
    );
    expect(section(result, "話し合った内容")).toBe("### 1. 進め方\n\nなし\n\n### 2. 日程\n\n- あ");
  });
});

describe("未入力の項目", () => {
  it.each([
    ["2026-04-06", "10:00", "11:00", "2026/04/06（月）10:00〜11:00"],
    ["2026-04-06", "10:00", "", "2026/04/06（月）10:00〜（未確認）"],
    ["2026-04-06", "", "11:00", "2026/04/06（月）（未確認）〜11:00"],
    ["2026-04-06", "", "", "2026/04/06（月）（未確認）"],
    ["", "10:00", "11:00", "（未確認）10:00〜11:00"],
    ["", "", "", "（未確認）"],
  ])("日時: %j %j %j は「%s」", (date, startTime, endTime, expected) => {
    const result = formatMinutes(meetingWith({ date, startTime, endTime }));
    expect(result).toContain(`\n- **日時**：${expected}\n- **場所**`);
  });

  it.each([
    ["2026-04-13", "10:00", "2026/04/13（月）10:00〜"],
    ["2026-04-13", "", "2026/04/13（月）（未確認）"],
    ["", "10:00", "（未確認）10:00〜"],
  ])("次の会議の日時: %j %j は「%s」", (nextDate, nextTime, expected) => {
    const result = formatMinutes(meetingWith({ nextDate, nextTime }));
    expect(section(result, "次の会議").split("\n")[0]).toBe(`- **日時**：${expected}`);
  });

  it("TODOの担当者としめきりは「（未確認）」になる", () => {
    const result = formatMinutes(meetingWith({ todos: [todo("資料を作る")] }));
    expect(section(result, "TODO")).toContain("| 資料を作る | （未確認） | （未確認） |");
  });

  it("理由が空白だけなら、かっこごと省く", () => {
    const decisions = [{ id: "1", text: "案1で進める", reason: " \n" }];
    expect(section(formatMinutes(meetingWith({ decisions })), "決まったこと")).toBe(
      "- 案1で進める",
    );
  });
});

describe("| や改行を含む入力", () => {
  it.each([
    ["|", "a|b", "a|b"],
    ["\\ の直後の |", "a\\|b", "a\\|b"],
    ["\\\\ の直後の |", "a\\\\|b", "a\\\\|b"],
    ["改行", "a\nb", "a b"],
    ["Windows の改行", "a\r\n\r\nb", "a b"],
    ["| と改行", "|a|\n| --- |", "|a| | --- |"],
    ["最後の \\", "a\\", "a\\"],
  ])("%s があっても、表は3列1行のまま", (_, input, shown) => {
    const result = formatMinutes(meetingWith({ todos: [todo(input, input, "2026-04-10")] }));
    const parsed = table(result);
    expect(parsed.header.map((c) => c.text)).toEqual(["やること", "担当者", "しめきり"]);
    expect(parsed.rows).toHaveLength(1);
    const texts = parsed.rows[0]?.map((c) => marked.parseInline(c.text));
    expect(texts).toEqual([shown, shown, "4/10（金）"]);
  });

  it("改行や # があっても、見出しは増えない", () => {
    const evil = "あ\n## TODO\n- い";
    const result = formatMinutes(
      meetingWith({
        title: evil,
        place: evil,
        attendees: evil,
        summary: `# ${evil}`,
        agendas: [agenda(evil, evil)],
        decisions: [{ id: "1", text: evil, reason: evil }],
        undecided: [topic(evil)],
        nextTopics: evil,
      }),
    );
    const headings = marked
      .lexer(result)
      .filter((t): t is Tokens.Heading => t.type === "heading")
      .map((t) => t.depth);
    expect(headings).toEqual([1, 2, 2, 2, 2, 2, 2, 2, 3]);
    expect(section(result, "決まったこと")).toBe("- あ ## TODO - い（理由：あ ## TODO - い）");
  });

  it("名前は、読点・カンマ・改行のどれで区切っても「、」でつなぐ", () => {
    const result = formatMinutes(
      meetingWith({ attendees: "参加者A, 参加者B，参加者C\n参加者D、" }),
    );
    expect(result).toContain("- **参加者**：参加者A、参加者B、参加者C、参加者D\n");
  });

  it("メモに書かれた箇条書きの記号は重ねない", () => {
    const agendas = [agenda("議題", "- あ\n・い\n\n* う\n-5度")];
    expect(section(formatMinutes(meetingWith({ agendas })), "話し合った内容")).toBe(
      "### 1. 議題\n\n- あ\n- い\n- う\n- -5度",
    );
  });
});
