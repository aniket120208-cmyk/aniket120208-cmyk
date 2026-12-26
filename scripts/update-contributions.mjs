#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';

const AUTHOR = 'aniket120208-cmyk';
const START_MARKER = '<!-- OSC:START -->';
const END_MARKER = '<!-- OSC:END -->';

// Personal/training repositories that should not appear in the Open Source Contributions table.
const EXCLUDED_REPOSITORIES = new Set(
  [
    'MonuChaudhary14/docusaurus-2026',
    'shaf-qa25/ResumeBuilder',
    'Sanyam26362/Big_Data',
    'SoftwareIncubator-Trainee-s/git-training-task-template',
    'SoftwareIncubator-Trainee-s/git-training-task-template-Aniket',
  ].map((repo) => repo.toLowerCase()),
);

const PROJECT_NAMES = {
  'meilisearch/meilisearch-dart': 'Meilisearch Dart',
  'zulip/zulip-flutter': 'Zulip Flutter',
  'openfoodfacts/smooth-app': 'Open Food Facts Smooth App',
  'casama-ai/casama': 'Casama',
  'foss42/apidash': 'API Dash',
};

async function searchPrs(query, sort) {
  const params = new URLSearchParams({
    q: `author:${AUTHOR} type:pr ${query}`,
    per_page: '100',
    sort,
    order: 'desc',
  });
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': `${AUTHOR}-profile-readme`,
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`https://api.github.com/search/issues?${params}`, {
    headers,
  });
  if (!response.ok) {
    throw new Error(`GitHub API ${response.status}: ${await response.text()}`);
  }
  const data = await response.json();
  return data.items ?? [];
}

function repositoryFromUrl(url) {
  const prefix = 'https://api.github.com/repos/';
  return url.startsWith(prefix) ? url.slice(prefix.length) : url.split('/repos/').pop();
}

function isIncluded(pr) {
  const repository = repositoryFromUrl(pr.repository_url);
  const [owner] = repository.split('/');
  return (
    owner.toLowerCase() !== AUTHOR.toLowerCase() &&
    !EXCLUDED_REPOSITORIES.has(repository.toLowerCase())
  );
}

function escapeCell(text) {
  return text.replace(/\s+/g, ' ').trim().replaceAll('|', '\\|');
}

function renderRow(pr, status) {
  const repository = repositoryFromUrl(pr.repository_url);
  const project = PROJECT_NAMES[repository] ?? repository;
  const projectUrl = `https://github.com/${repository}`;
  return `| **[${project}](${projectUrl})** | [#${pr.number} — ${escapeCell(pr.title)}](${pr.html_url}) | ${status} |`;
}

async function main() {
  const [openPrs, mergedPrs] = await Promise.all([
    searchPrs('is:open', 'created'),
    searchPrs('is:merged', 'updated'),
  ]);
  const open = openPrs.filter(isIncluded);
  const merged = mergedPrs.filter(isIncluded);

  const lines = [
    '| Project | Contribution | Status |',
    '| :--- | :--- | :--- |',
    ...open.map((pr) => renderRow(pr, 'Open PR')),
    ...merged.map((pr) => renderRow(pr, 'Merged')),
  ];

  const readmePath = new URL('../README.md', import.meta.url);
  const original = await readFile(readmePath, 'utf8');
  const start = original.indexOf(START_MARKER);
  const end = original.indexOf(END_MARKER);
  if (start === -1 || end === -1 || end < start) {
    throw new Error(`Could not find ${START_MARKER} ... ${END_MARKER} in README.md`);
  }

  const replacement = `${START_MARKER}\n${lines.join('\n')}\n${END_MARKER}`;
  const updated =
    original.slice(0, start) + replacement + original.slice(end + END_MARKER.length);

  if (updated === original) {
    console.log('README.md already up to date.');
    return;
  }

  await writeFile(readmePath, updated, 'utf8');
  console.log(
    `Updated README.md with ${open.length} open PR(s) and ${merged.length} merged PR(s).`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
