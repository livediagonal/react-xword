import { test, expect, type Page } from "@playwright/test";

// Solution of examples/public/example.ipuz (5x5, two black corners).
const SOLUTION = ["ELI..", "MINI.", "FRAME", ".APPS", "..TSP"];
const cell = (page: Page, r: number, c: number) =>
  page.locator(`[data-row="${r}"][data-col="${c}"]`);
const across = (page: Page) => page.locator(".solver-clue-section").nth(0);
const down = (page: Page) => page.locator(".solver-clue-section").nth(1);
// Human-ish typing speed. See the "fast typing" test for what happens without it.
const type = (page: Page, text: string) =>
  page.keyboard.type(text, { delay: 50 });

async function start(page: Page, query = "") {
  await page.goto("/" + query);
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.locator(".modal-overlay")).toHaveCount(0);
}

async function letters(page: Page) {
  const rows: string[] = [];
  for (let r = 0; r < 5; r++) {
    let s = "";
    for (let c = 0; c < 5; c++) {
      const el = cell(page, r, c);
      if ((await el.getAttribute("class"))?.includes("black-cell")) s += ".";
      else s += (await el.innerText()).replace(/\d/g, "").trim() || " ";
    }
    rows.push(s);
  }
  return rows;
}

test.describe("desktop keyboard", () => {
  test.skip(({ isMobile }) => isMobile, "physical keyboard only");

  test("splash starts the puzzle and calls onStart once", async ({ page }) => {
    await start(page);
    expect(await page.evaluate(() => window.__xw.starts)).toBe(1);
    await expect(page.locator(".active-cell")).toHaveCount(1);
  });

  test("the puzzle opens on 1-Across and typing fills it", async ({ page }) => {
    await start(page);
    await expect(
      across(page).locator(".solver-clue-item.active"),
    ).toContainText("Nickname");
    await type(page, "ELI");
    expect((await letters(page))[0]).toBe("ELI..");
  });

  test("finishing a word jumps to the next clue", async ({ page }) => {
    await start(page);
    await type(page, "ELI");
    await expect(
      across(page).locator(".solver-clue-item.active"),
    ).toContainText("Car brand");
    await type(page, "MINI");
    expect((await letters(page))[1]).toBe("MINI.");
  });

  test("fast typing does not drop letters", async ({ page }) => {
    // Regression: keys used to act on the focused cell, which trails the
    // cursor by a frame, so typing "ELI" quickly came out as "LI".
    await start(page);
    await page.keyboard.type("ELI");
    expect((await letters(page))[0]).toBe("ELI..");
  });

  test("clicking the active cell toggles direction", async ({ page }) => {
    await start(page);
    await cell(page, 0, 0).click(); // already the active cell
    await expect(down(page).locator(".solver-clue-item.active")).toContainText(
      "MRI",
    );
    await type(page, "EMF");
    const g = await letters(page);
    expect(
      g
        .map((r) => r[0])
        .join("")
        .slice(0, 3),
    ).toBe("EMF");
  });

  test("backspace clears the previous letter", async ({ page }) => {
    await start(page);
    await type(page, "EL");
    await page.keyboard.press("Backspace");
    await page.keyboard.press("Backspace");
    expect((await letters(page))[0].trim()).toBe("..");
  });

  test("Tab moves to the next clue", async ({ page }) => {
    await start(page);
    await page.keyboard.press("Tab");
    await expect(
      across(page).locator(".solver-clue-item.active"),
    ).toContainText("Car brand");
  });

  test("a correct grid completes the puzzle", async ({ page }) => {
    await start(page);
    await type(page, SOLUTION.join("").replaceAll(".", ""));
    await expect
      .poll(() => page.evaluate(() => window.__xw.completions.length))
      .toBe(1);
    await expect(page.locator(".crossword-grid.completed-puzzle")).toHaveCount(
      1,
    );
  });

  test("a full but wrong grid says so and does not complete", async ({
    page,
  }) => {
    await start(page);
    await type(page, SOLUTION.join("").replaceAll(".", "").slice(0, -1) + "X");
    await expect(page.getByText("Not quite right")).toBeVisible();
    expect(await page.evaluate(() => window.__xw.completions.length)).toBe(0);
  });
});

test.describe("checking", () => {
  test.skip(({ isMobile }) => isMobile, "physical keyboard only");

  test("Check Puzzle marks wrong letters and leaves empty cells alone", async ({
    page,
  }) => {
    await start(page);
    await type(page, "EXI");
    await page.getByRole("button", { name: "Toggle actions menu" }).click();
    await page.getByRole("button", { name: "Check Puzzle" }).click();
    await expect(cell(page, 0, 1)).toHaveClass(/incorrect/);
    await expect(cell(page, 0, 0)).toHaveClass(/validated-cell/);
    await expect(cell(page, 0, 0)).not.toHaveClass(/incorrect/);
    await expect(cell(page, 1, 0)).not.toHaveClass(/validated-cell/);
  });
});

test.describe("mobile virtual keyboard", () => {
  test.skip(({ isMobile }) => !isMobile, "touch layout only");

  test("virtual keys enter letters", async ({ page }) => {
    await start(page);
    await expect(page.locator(".virtual-keyboard")).toBeVisible();
    for (const k of "ELI")
      await page
        .locator(".keyboard-key", { hasText: new RegExp(`^${k}$`) })
        .tap();
    expect((await letters(page))[0]).toBe("ELI..");
  });

  test("next-clue button advances", async ({ page }) => {
    await start(page);
    await page.getByRole("button", { name: "Next clue" }).tap();
    await expect(page.locator(".virtual-keyboard .clue-text")).toContainText(
      "Car brand",
    );
  });
});

test.describe("visual", () => {
  test("splash", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
    await expect(page).toHaveScreenshot("splash.png");
  });

  test("mid-solve", async ({ page, isMobile }) => {
    await start(page);
    if (isMobile) await cell(page, 1, 0).tap();
    else await cell(page, 1, 0).click();
    if (!isMobile) await type(page, "MI");
    await expect(page).toHaveScreenshot("mid-solve.png", {
      mask: [page.locator(".solver-timer")],
    });
  });

  test("dark mode", async ({ page }) => {
    await start(page, "?dark=1");
    await expect(page).toHaveScreenshot("dark.png", {
      mask: [page.locator(".solver-timer")],
    });
  });

  test("already complete", async ({ page }) => {
    await page.goto("/?complete=1");
    await expect(page.locator(".crossword-grid.completed-puzzle")).toHaveCount(
      1,
    );
    await expect(page).toHaveScreenshot("complete.png");
  });
});
