import { expect, test } from "@playwright/test";

const repos = [
  "ai-chatweb-supporter",
  "focus-multi-view-chrome-xtenstion",
  "SnapZip",
  "svg-skills",
  "antigravity-quota-quickcheck",
  "chromium-extensions-random-string-generator",
];

test("small projects without demos show only their repository link", async ({ page }) => {
  await page.route("https://api.github.com/users/the-long-ride/repos?**", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto("/projects/");
  const section = page.locator(".small-section");
  await expect(section.getByRole("heading", { name: "Small projects" })).toBeVisible();
  await expect(section.locator(".small-item")).toHaveCount(repos.length);
  const hrefs = await section
    .getByRole("link")
    .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
  expect(hrefs).toEqual(repos.map((repo) => `https://github.com/the-long-ride/${repo}`));
});

test("a small project with a GitHub website has a direct demo link and a detail embed", async ({
  page,
}) => {
  const demo = "https://example.com/snapzip";
  await page.route("https://api.github.com/users/the-long-ride/repos?**", (route) =>
    route.fulfill({ json: [{ name: "SnapZip", homepage: demo }] }),
  );
  await page.route(demo, (route) => route.fulfill({ body: "SnapZip demo" }));

  await page.goto("/projects/");
  const row = page.locator(".small-item").filter({ hasText: "SnapZip" });
  await expect(row.getByRole("link", { name: "Demo" })).toHaveAttribute("href", demo);
  await row.getByRole("link", { name: "Details" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "SnapZip" })).toBeVisible();
  await expect(page.getByTitle("SnapZip demo")).toHaveAttribute("src", demo);
  await expect(page.getByRole("link", { name: "Open demo" })).toHaveAttribute("href", demo);
});

test("small projects sit between released work and contributions", async ({ page }) => {
  await page.goto("/projects/");
  const order = await page
    .locator(".project-list, .small-section, .contrib-section")
    .evaluateAll((nodes) => nodes.map((node) => node.className.split(" ")[0]));
  expect(order).toEqual(["project-list", "small-section", "contrib-section"]);
});
