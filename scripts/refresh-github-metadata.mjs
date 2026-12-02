import { readFile, writeFile } from "node:fs/promises";
import { getRepositoryMetadata, portfolioRepositories } from "../src/lib/github-metadata.ts";

const snapshotPath = new URL("../src/data/github-snapshot.json", import.meta.url);
const prior = JSON.parse(await readFile(snapshotPath, "utf8"));
const next = {};
for (const slug of Object.keys(portfolioRepositories).sort()) {
  next[slug] = await getRepositoryMetadata(slug, fetch, prior);
}

await writeFile(snapshotPath, `${JSON.stringify(next, null, 2)}\n`);
console.log(`Updated ${Object.keys(next).length} repository metadata entries.`);
