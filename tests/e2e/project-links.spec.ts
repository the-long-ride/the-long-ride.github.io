import { expect, test } from "@playwright/test";

const homepages = {
  engram: "https://the-long-ride.github.io/engram/",
  "markdown-explorer": "https://the-long-ride.github.io/markdown-explorer/",
  "markdown-them": "https://the-long-ride.github.io/markdown-them/",
};

for (const [slug, href] of Object.entries(homepages)) {
  test(`${slug} detail links to its homepage`, async ({ page }) => {
    await page.goto(`/projects/${slug}/`);
    const link = page.locator(".case-study-links a", { hasText: "Homepage" });
    await expect(link).toHaveAttribute("href", href);
  });
}

test("featured project case study links to dynamic release and downloads", async ({ page }) => {
  await page.goto("/projects/markdown-explorer/");
  const releaseLink = page.locator(".case-study-links a", { hasText: /Release v/ });
  await expect(releaseLink).toHaveAttribute(
    "href",
    /^https:\/\/github\.com\/the-long-ride\/markdown-explorer\/releases\/tag\/v/,
  );
  const downloadLink = page.locator(".case-study-links a", { hasText: /downloads/ });
  await expect(downloadLink).toHaveAttribute(
    "href",
    "https://github.com/the-long-ride/markdown-explorer/releases",
  );
  const logoLink = page.locator(".case-study-logo-link");
  await expect(logoLink).toHaveAttribute(
    "href",
    "https://github.com/the-long-ride/markdown-explorer",
  );
});

test("Markdown Explorer links to its demo in the list and embeds it in the case study", async ({
  page,
}) => {
  const video = "https://www.youtube.com/watch?v=44lXcn-hWe0";
  await page.route("https://www.youtube-nocookie.com/**", (route) =>
    route.fulfill({ body: "Video" }),
  );
  await page.goto("/projects/");
  const demoLink = page
    .locator('[data-project="markdown-explorer"]')
    .getByRole("link", { name: "Demo" });
  await expect(demoLink).toHaveAttribute("href", video);
  await demoLink.click({ trial: true });

  await page.goto("/projects/markdown-explorer/");
  await expect(page.getByTitle("Markdown Explorer demo")).toHaveAttribute(
    "src",
    "https://www.youtube-nocookie.com/embed/44lXcn-hWe0",
  );
  await expect(page.getByRole("link", { name: "Open demo" })).toHaveAttribute("href", video);
});

test("updates an existing project from GitHub without a rebuild", async ({ page }) => {
  const repo = "https://github.com/the-long-ride/opendrive";
  const demo = "https://example.com/opendrive-demo";
  let pushedAt = "2026-11-30T00:00:00Z";
  let rateLimited = false;
  await page.clock.install();
  await page.route("https://api.github.com/users/the-long-ride/repos?**", (route) =>
    rateLimited
      ? route.fulfill({ status: 403 })
      : route.fulfill({
          json: [
            {
              name: "opendrive",
              html_url: repo,
              homepage: demo,
              language: "Rust",
              stargazers_count: 123,
              pushed_at: pushedAt,
            },
          ],
        }),
  );
  await page.route("https://api.github.com/repos/the-long-ride/*/releases**", (route) =>
    route.fulfill({
      json: [
        {
          tag_name: "v99.0.0",
          html_url: repo + "/releases/tag/v99.0.0",
          assets: [{ download_count: 432 }],
        },
      ],
    }),
  );
  await page.route(demo, (route) => route.fulfill({ body: "Demo" }));

  await page.goto("/projects/");
  const card = page.locator('[data-project="opendrive"]');
  await expect(card.getByRole("link", { name: "v99.0.0" })).toBeVisible();
  await expect(card.getByRole("link", { name: /432 assets/ })).toBeVisible();
  await expect(card.getByRole("link", { name: "Demo" })).toHaveAttribute("href", demo);

  await page.goto("/projects/opendrive/");
  await expect(page.getByTitle("OpenDrive demo")).toHaveAttribute("src", demo);
  await expect(page.getByTitle("OpenDrive demo")).toHaveAttribute(
    "sandbox",
    "allow-scripts allow-forms",
  );
  await expect(page.getByRole("link", { name: "Open demo" })).toHaveAttribute("href", demo);
  await expect(page.locator(".project-meta")).toContainText("Nov 30, 2026");

  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  pushedAt = "2026-12-01T00:00:00Z";
  await page.clock.fastForward(17 * 60 * 1000);
  await expect(page.locator(".project-meta")).toContainText("Nov 30, 2026");

  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { value: false, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect(page.locator(".project-meta")).toContainText("Dec 1, 2026");

  pushedAt = "2026-12-02T00:00:00Z";
  await page.clock.fastForward(15 * 60 * 1000);
  await expect(page.locator(".project-meta")).toContainText("Dec 2, 2026");

  rateLimited = true;
  await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().includes("/users/the-long-ride/repos") && response.status() === 403,
    ),
    page.clock.fastForward(15 * 60 * 1000),
  ]);
  await expect(page.locator(".project-meta")).toContainText("Dec 2, 2026");
  await expect(page.getByRole("link", { name: "Open demo" })).toHaveAttribute("href", demo);
});

test("Markdown Them links and embeds its web demo when GitHub is unavailable", async ({ page }) => {
  const demo = homepages["markdown-them"];
  await page.route("https://api.github.com/users/the-long-ride/repos?**", (route) =>
    route.fulfill({ status: 403 }),
  );
  await page.route(demo, (route) => route.fulfill({ body: "Markdown Them web app" }));
  await page.goto("/projects/");
  await expect(
    page.locator('[data-project="markdown-them"]').getByRole("link", { name: "Demo" }),
  ).toHaveAttribute("href", demo);

  await page.goto("/projects/markdown-them/");
  await expect(page.getByTitle("Markdown Them demo")).toHaveAttribute("src", demo);
  await expect(page.getByTitle("Markdown Them demo")).toHaveAttribute(
    "sandbox",
    /allow-same-origin/,
  );
});
