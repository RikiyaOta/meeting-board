import { expect, test, type Page } from "@playwright/test";

/** スマホでは書き込む欄を1つずつ出すので、先に切り替える */
async function openPanel(page: Page, tab: string) {
  const button = page.getByRole("group", { name: "書き込む欄" }).getByRole("button", { name: tab });
  if (await button.isVisible()) await button.click();
}

const view = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "画面" }).getByRole("button", { name });

test("会議を1回分進めると、決めた形式の議事録をコピーできる", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.clock.install({ time: new Date("2026-04-06T10:00:00+09:00") });
  await page.goto("/");

  // 会議前
  await page.getByLabel("会議名").fill("定例会議");
  await page.getByLabel("日付").fill("2026-04-06");
  await page.getByLabel("開始").fill("10:00");
  await page.getByLabel("終了", { exact: true }).fill("11:00");
  await page.getByLabel("場所").fill("会議室A");
  await page.getByLabel("参加者").fill("参加者A、参加者B");
  await page.getByLabel("進行").fill("参加者A");
  await page.getByLabel("書記").fill("参加者B");
  await page.getByLabel("議題", { exact: true }).fill("進め方");
  await page.getByLabel("持ち時間（分）").first().fill("10");
  await page.getByLabel("議題", { exact: true }).nth(1).fill("日程");
  await page.getByLabel("持ち時間（分）").nth(1).fill("5");
  await page.getByRole("button", { name: "会議を始める" }).click();

  // 会議中: 1つ目の議題
  const board = page.getByRole("region", { name: "今の議題" });
  await expect(board.getByRole("heading")).toHaveText("進め方");
  await expect(board.getByRole("timer")).toHaveText("10:00");
  await page.getByLabel("「進め方」のメモ").fill("案1と案2を比べた\nロゴの色");
  await page.getByRole("button", { name: "「あとで話す」へ移す" }).click();
  await expect(page.getByLabel("「進め方」のメモ")).toHaveValue("案1と案2を比べた");

  await openPanel(page, "決定");
  await page.getByPlaceholder("決まったことを書く").first().fill("案1で進める");
  await page.getByPlaceholder("理由（なくてもよい）").first().fill("早く始められる");
  await page.getByPlaceholder("決まったことを書く").nth(1).fill("毎週集まる");
  await openPanel(page, "TODO");
  await page.getByPlaceholder("やることを書く").first().fill("A|B 案の資料を作る");
  await page.getByLabel("担当者").first().fill("参加者A");
  await page.getByLabel("しめきり").first().fill("2026-04-10");

  // 時間が来ると色が変わる
  const colorOf = () => board.evaluate((el) => getComputedStyle(el).backgroundColor);
  const before = await colorOf();
  await page.clock.runFor("09:59");
  await expect(board.getByRole("status")).toHaveText("残り");
  expect(await colorOf()).toBe(before);
  await page.clock.runFor("00:13");
  await expect(board.getByRole("status")).toHaveText("時間です");
  expect(await colorOf()).not.toBe(before);

  // 読み込み直しても続きから
  await page.reload();
  await expect(board.getByRole("status")).toHaveText("時間です");

  // 2つ目の議題
  await page.getByRole("button", { name: "次の議題" }).click();
  await expect(board.getByRole("heading")).toHaveText("日程");
  await expect(board.getByRole("timer")).toHaveText("5:00");
  await openPanel(page, "未決");
  await page.getByPlaceholder("決まらなかったことを書く").first().fill("予算");
  await openPanel(page, "あとで");
  await expect(page.getByLabel("あとで話すこと").first()).toHaveValue("ロゴの色");
  await page.getByRole("button", { name: "会議を終える" }).click();

  // 終了
  await page.getByRole("textbox", { name: "まとめ" }).fill("案1で進める。");
  await page.getByLabel("日付").fill("2026-04-13");
  await page.getByLabel("開始").fill("10:00");
  await page.getByLabel("場所").fill("オンライン");
  await page.getByLabel("話すこと").fill("予算");
  await page.getByRole("button", { name: "議事録をコピー" }).click();
  await expect(page.getByText("コピーしました")).toBeVisible();

  const expected = `# 定例会議 議事録

- **日時**：2026/04/06（月）10:00〜11:00
- **場所**：会議室A
- **参加者**：参加者A、参加者B
- **欠席者**：なし
- **進行**：参加者A
- **書記**：参加者B

## まとめ

案1で進める。

## 議題

1. 進め方
2. 日程

## 決まったこと

- 案1で進める（理由：早く始められる）
- 毎週集まる

## TODO

| やること | 担当者 | しめきり |
| --- | --- | --- |
| A\\|B 案の資料を作る | 参加者A | 4/10（金） |

## 決まらなかったこと・次回に持ちこすこと

- 予算
- ロゴの色

## 次の会議

- **日時**：2026/04/13（月）10:00〜
- **場所**：オンライン
- **話すこと**：予算

## 話し合った内容

### 1. 進め方

- 案1と案2を比べた

### 2. 日程

なし
`;
  expect(await page.getByLabel("議事録の本文").textContent()).toBe(expected);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(expected);
});

test("全消去すると、画面からもブラウザの保存先からも消える", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("会議名").fill("定例会議");
  await page.reload();
  await expect(page.getByLabel("会議名")).toHaveValue("定例会議");

  await page.getByRole("button", { name: "全消去" }).click();
  await page.getByRole("button", { name: "やめる" }).click();
  await expect(page.getByLabel("会議名")).toHaveValue("定例会議");

  await page.getByRole("button", { name: "全消去" }).click();
  await page.getByRole("button", { name: "すべて消す" }).click();
  await expect(page.getByLabel("会議名")).toHaveValue("");
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test("外部への通信は、ブラウザが止める", async ({ page }) => {
  await page.goto("/");
  const blocked = await page.evaluate(() =>
    fetch("https://example.com/").then(
      () => false,
      () => true,
    ),
  );
  expect(blocked).toBe(true);
  const csp = (await page.request.get("/")).headers()["content-security-policy"];
  expect(csp).toContain("connect-src 'none'");
});

test("保存されたデータが壊れていても開ける", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("meeting-board", '{"title":1}'));
  await page.reload();
  await expect(page.getByLabel("会議名")).toHaveValue("");
});

test("Enter で次の行へ移り、横にはみ出さない", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("議題", { exact: true }).fill("とても長い議題".repeat(12));
  await page.getByLabel("議題", { exact: true }).first().press("Enter");
  await expect(page.getByLabel("議題", { exact: true }).nth(1)).toBeFocused();
  for (const name of ["会議前", "会議中", "終了・議事録"]) {
    await view(page, name).click();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, name).toBeLessThanOrEqual(0);
  }
});

test("画面の幅が変わっても、担当者としめきりが読める幅で出る", async ({ page, isMobile }) => {
  await page.goto("/");
  await view(page, "会議中").click();
  await openPanel(page, "TODO");
  for (const width of isMobile ? [320, 393] : [820, 1024, 1280, 1500, 1920]) {
    await page.setViewportSize({ width, height: 768 });
    for (const name of ["担当者", "しめきり"]) {
      const box = await page.getByLabel(name).boundingBox();
      expect(box?.width, `${width}px の${name}`).toBeGreaterThanOrEqual(150);
    }
  }
});

test("Clipboard API が使えなくても、議事録をコピーできる", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read"]);
  await page.addInitScript(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error("許可されていない"));
  });
  await page.goto("/");
  await page.getByLabel("会議名").fill("定例会議");
  await view(page, "終了・議事録").click();
  await page.getByRole("button", { name: "議事録をコピー" }).click();
  await expect(page.getByText("コピーしました")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied.trimEnd()).toBe((await page.getByLabel("議事録の本文").textContent())?.trimEnd());
});
