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
  // Freeze the clock (timers still run) so the solve timer reads 0:00 and
  // screenshots can show it instead of masking it.
  await page.clock.setFixedTime(new Date("2026-12-24T12:00:00Z"));
  await page.goto("/" + query);
  await page.getByRole("button", { name: "Start" }).click();
  await expect(page.locator(".modal-overlay")).toHaveCount(0);
  // The theme's webfonts load when first used; screenshot them, not fallbacks.
  await page.evaluate(() => document.fonts.ready);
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
    await expect(page).toHaveScreenshot("mid-solve.png");
  });

  test("dark mode", async ({ page }) => {
    await start(page, "?dark=1");
    await expect(page).toHaveScreenshot("dark.png");
  });

  test("already complete", async ({ page }) => {
    await page.goto("/?complete=1");
    await expect(page.locator(".crossword-grid.completed-puzzle")).toHaveCount(
      1,
    );
    await expect(page).toHaveScreenshot("complete.png");
  });
});

test.describe("theming", () => {
  const bg = (page: Page, r: number, c: number) =>
    cell(page, r, c).evaluate((e) => getComputedStyle(e).backgroundColor);

  test("a bare grid gets the default tokens without a solver around it", async ({
    page,
  }) => {
    await page.goto("/?bare=1");
    await expect(cell(page, 0, 0)).toHaveText(/E/);
    expect(await bg(page, 0, 3)).toBe("rgb(0, 0, 0)"); // --xw-cell-black
    expect(await bg(page, 0, 0)).toBe("rgb(253, 207, 50)"); // --xw-cell-active
    await expect(page.locator(".crossword-wrapper")).toHaveScreenshot(
      "bare.png",
    );
  });

  test("the Live Diagonal theme restyles the solver", async ({ page }) => {
    await start(page, "?theme=livediagonal");
    expect(await bg(page, 0, 3)).toBe("rgb(20, 20, 20)"); // --ld-ink
    expect(await bg(page, 0, 0)).toBe("rgb(255, 199, 44)"); // --ld-yellow
    expect(await bg(page, 0, 1)).toBe("rgb(255, 231, 163)"); // --ld-yellow-soft
    await expect(page).toHaveScreenshot("theme-livediagonal.png");
  });

  test("the theme reaches a bare grid too", async ({ page }) => {
    await page.goto("/?bare=1&theme=livediagonal");
    await expect(cell(page, 0, 0)).toHaveText(/E/);
    expect(await bg(page, 0, 3)).toBe("rgb(20, 20, 20)");
    expect(await bg(page, 0, 0)).toBe("rgb(255, 199, 44)");
  });

  test("the theme has a night mode", async ({ page, isMobile }) => {
    await start(page, "?dark=1&theme=livediagonal");
    expect(await bg(page, 2, 2)).toBe("rgb(34, 33, 29)"); // --ld-night-surface
    expect(await bg(page, 0, 3)).toBe("rgb(0, 0, 0)");
    expect(await bg(page, 0, 0)).toBe("rgb(255, 199, 44)"); // --ld-yellow
    expect(await bg(page, 0, 1)).toBe("rgb(90, 72, 16)"); // --ld-night-yellow-soft
    if (isMobile) await cell(page, 1, 0).tap();
    else {
      await cell(page, 1, 0).click();
      await type(page, "MI");
    }
    await expect(page).toHaveScreenshot("theme-livediagonal-dark.png");
  });
});
