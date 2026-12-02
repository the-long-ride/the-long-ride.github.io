import {
  fetchGithubReleases,
  formatPushDate,
  normalizeReleaseMetadata,
  type GithubRepositoryResponse,
} from "../../lib/github-metadata";
import { getProjectDemo } from "../../lib/project-demo";

const api = "https://api.github.com";
const owner = "the-long-ride";
const refreshInterval = 15 * 60 * 1000;
const projects = document.querySelectorAll<HTMLElement>("[data-github-repository]");
let nextRefresh = 0;
let refreshing = false;
let refreshTimer: number | undefined;

async function githubPage<T>(path: string, page: number) {
  const response = await fetch(`${api}${path}?per_page=100&page=${page}`, {
    headers: { Accept: "application/vnd.github+json" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
  const items = (await response.json()) as T[];
  return { items, hasNext: response.headers.get("link")?.includes('rel="next"') ?? false };
}

async function listRepositories(needed: Set<string>) {
  const repositories = new Map<string, GithubRepositoryResponse>();
  for (let page = 1; repositories.size < needed.size; page++) {
    const { items, hasNext } = await githubPage<GithubRepositoryResponse>(
      `/users/${owner}/repos`,
      page,
    );
    for (const repo of items) {
      const name = repo.name.toLowerCase();
      if (needed.has(name)) repositories.set(name, repo);
    }
    if (!hasNext) break;
  }
  return repositories;
}

function updateField(root: HTMLElement, text: string) {
  const value = root.querySelector("[data-github-value]");
  if (value && value.textContent !== text) value.textContent = text;
  root.hidden = !text;
  return value;
}

function updateDemo(root: HTMLElement, homepage?: string | null) {
  const target = root.querySelector<HTMLElement>("[data-github-demo]");
  if (!target) return;

  const demo = getProjectDemo(homepage);
  target.hidden = !demo;
  const link =
    target instanceof HTMLAnchorElement ? target : target.querySelector("[data-github-demo-link]");
  const frame = target.querySelector("iframe");
  if (demo) {
    link?.setAttribute("href", demo.href);
    if (frame && frame.getAttribute("src") !== demo.embed) {
      frame.setAttribute("sandbox", demo.sandbox);
      frame.src = demo.embed;
    }
  } else {
    link?.removeAttribute("href");
    frame?.removeAttribute("src");
  }
}

async function updateProject(root: HTMLElement, repo: GithubRepositoryResponse) {
  const language = root.querySelector<HTMLElement>("[data-github-language]");
  if (language) updateField(language, repo.language ?? "");
  const pushed = root.querySelector<HTMLElement>("[data-github-pushed]");
  if (pushed) {
    const date = formatPushDate(repo.pushed_at);
    const time = updateField(pushed, date);
    if (date && repo.pushed_at) time?.setAttribute("datetime", repo.pushed_at);
  }
  updateDemo(root, repo.homepage);

  if (!root.querySelector("[data-github-release], [data-github-downloads]")) return;
  const releases = await fetchGithubReleases(`${api}/repos/${owner}/${repo.name}`);
  const metadata = normalizeReleaseMetadata(releases);
  const release = metadata.latestRelease;
  for (const link of root.querySelectorAll<HTMLAnchorElement>("[data-github-release]")) {
    updateField(link, release?.tag ?? "");
    if (release) link.href = release.url;
  }
  const releaseFallback = root.querySelector<HTMLElement>("[data-github-release-fallback]");
  if (releaseFallback) releaseFallback.hidden = Boolean(release);
  const releaseRow = root.querySelector<HTMLElement>("[data-github-release-row]");
  if (releaseRow) releaseRow.hidden = !release;

  const downloads = metadata.totalDownloads;
  const downloadsRow = root.querySelector<HTMLElement>("[data-github-downloads-row]");
  if (downloadsRow) downloadsRow.hidden = !downloads;
  for (const link of root.querySelectorAll<HTMLAnchorElement>("[data-github-downloads]")) {
    updateField(link, downloads ? downloads.toLocaleString() : "");
    if (downloads) link.href = `${repo.html_url}/releases`;
  }
}

async function refreshProjects() {
  refreshing = true;
  nextRefresh = Date.now() + refreshInterval;
  try {
    const targets = Array.from(projects, (root) => ({
      root,
      name: root.getAttribute("data-github-repository")?.toLowerCase() ?? "",
    }));
    const repositories = await listRepositories(new Set(targets.map(({ name }) => name)));
    await Promise.allSettled(
      targets.map(({ root, name }) => {
        const repo = repositories.get(name);
        if (repo) return updateProject(root, repo);
      }),
    );
  } catch {
    // Keep the last rendered values when GitHub is unreachable or rate limited.
  } finally {
    refreshing = false;
    scheduleRefresh();
  }
}

function scheduleRefresh() {
  window.clearTimeout(refreshTimer);
  if (refreshing || document.hidden) return;
  refreshTimer = window.setTimeout(refreshProjects, Math.max(0, nextRefresh - Date.now()));
}

if (projects.length) {
  scheduleRefresh();
  document.addEventListener("visibilitychange", scheduleRefresh);
  window.addEventListener("pageshow", scheduleRefresh);
}
