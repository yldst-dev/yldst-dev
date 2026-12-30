import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS_DIR = join(ROOT, "assets");
const README_PATH = join(ROOT, "README.md");
const FONT_STACK = "-apple-system, BlinkMacSystemFont, 'Pretendard Variable', 'Pretendard', 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif";

const THEMES = {
  light: {
    surface: "#F6F7FA",
    track: "#E7EAF1",
    border: "#DFE2EA",
    ink: "#11131A",
    muted: "#5C6270",
    subtle: "#7F8696",
    accent: "#2D74E8",
    primaryBg: "#11131A",
    primaryInk: "#FFFFFF",
    heat: ["#E7EAF1", "#C6DCFC", "#89B7FA", "#4E90F2", "#2D74E8"],
    langColors: ["#2D74E8", "#1F2430", "#2F9485", "#C58E2E", "#7B8498", "#C8CDD8"],
  },
  dark: {
    surface: "#14171F",
    track: "#202531",
    border: "#2A2F3D",
    ink: "#F2F4F8",
    muted: "#9AA2B3",
    subtle: "#747D90",
    accent: "#5B9BFF",
    primaryBg: "#F2F4F8",
    primaryInk: "#11131A",
    heat: ["#202531", "#1A2E4D", "#24477D", "#376EC4", "#5B9BFF"],
    langColors: ["#5B9BFF", "#DCE2F0", "#4EC2AE", "#DEB056", "#7E889E", "#3B4254"],
  },
};

const LANGUAGE_TONES = {
  Rust: { light: "#2D74E8", dark: "#5B9BFF" },
  TypeScript: { light: "#1F2430", dark: "#DCE2F0" },
  Java: { light: "#2F9485", dark: "#4EC2AE" },
  Go: { light: "#2F9485", dark: "#4EC2AE" },
  Kotlin: { light: "#7B8498", dark: "#9AA2B3" },
  Python: { light: "#C58E2E", dark: "#DEB056" },
  JavaScript: { light: "#C58E2E", dark: "#DEB056" },
  Swift: { light: "#C58E2E", dark: "#DEB056" },
  Svelte: { light: "#2D74E8", dark: "#5B9BFF" },
};

const TOPIC_DISPLAY = {
  gpui: "GPUI",
  "gpui-kit": "GPUI Kit",
  macos: "macOS",
  ios: "iOS",
  llm: "LLM",
  ai: "AI",
  ocr: "OCR",
  ffmpeg: "FFmpeg",
  wgpu: "WGPU",
  "base-ui": "Base UI",
  "llms-txt": "llms.txt",
  "cloudflare-workers": "Cloudflare",
  "desktop-app": "Desktop App",
  "clean-architecture": "Clean Architecture",
  "agent-skills": "Agent Skills",
  "design-system": "Design System",
  "cross-platform": "Cross-platform",
};

const REPO_LABEL_DISPLAY = {
  hentaichan: "HentaiChan",
};

const SKILL_REPOS = ["design-pro", "dsh-tools"];

const NON_CORE_LANGS = new Set(["CSS", "HTML", "SCSS", "Dockerfile", "Makefile", "Shell", "Nix", "Batchfile"]);

const OVERVIEW_QUERY = `
query($login: String!) {
  user(login: $login) {
    websiteUrl
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
    pinnedItems(first: 6, types: REPOSITORY) {
      nodes {
        ... on Repository {
          name
          description
          url
          homepageUrl
          stargazerCount
          isArchived
          pushedAt
          primaryLanguage {
            name
          }
          languages(first: 5, orderBy: {field: SIZE, direction: DESC}) {
            edges {
              size
              node {
                name
              }
            }
          }
          repositoryTopics(first: 5) {
            nodes {
              topic {
                name
              }
            }
          }
        }
      }
    }
  }
}
`;

const REPOS_PAGE_QUERY = `
query($login: String!, $after: String) {
  user(login: $login) {
    repositories(first: 100, after: $after, privacy: PUBLIC, isFork: false, orderBy: {field: PUSHED_AT, direction: DESC}) {
      totalCount
      pageInfo {
        hasNextPage
        endCursor
      }
      nodes {
        name
        description
        url
        homepageUrl
        stargazerCount
        isArchived
        pushedAt
        primaryLanguage {
          name
        }
        languages(first: 6, orderBy: {field: SIZE, direction: DESC}) {
          edges {
            size
            node {
              name
            }
          }
        }
        repositoryTopics(first: 10) {
          nodes {
            topic {
              name
            }
          }
        }
      }
    }
  }
}
`;

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function stripEmoji(value) {
  return String(value).replace(/\p{Extended_Pictographic}/gu, "").replace(/\s+/g, " ").trim();
}

function sanitizeCopy(value) {
  const cleaned = stripEmoji(value || "");
  if (!cleaned) {
    return "";
  }
  const interpunctRegex = new RegExp("\\s*[\\u00b7\\u2022\\u30fb\\u2219\\u2027]\\s*", "g");
  const segments = cleaned.split(interpunctRegex).filter(Boolean);
  if (segments.length > 1 && segments[0].length >= 12) {
    return segments[0].trim();
  }
  return cleaned.replace(interpunctRegex, ", ").trim();
}

function charUnit(ch) {
  const code = ch.codePointAt(0) || 0;
  if (
    (code >= 0xac00 && code <= 0xd7a3) ||
    (code >= 0x3000 && code <= 0x9fff) ||
    (code >= 0xff00 && code <= 0xffef)
  ) {
    return 1.0;
  }
  if (ch === " ") {
    return 0.3;
  }
  if (/[A-ZMW]/.test(ch)) {
    return 0.68;
  }
  if (/[ilI1.,:;!|()[\]/-]/.test(ch)) {
    return 0.34;
  }
  return 0.54;
}

function measureUnits(text) {
  let total = 0;
  for (const ch of text) {
    total += charUnit(ch);
  }
  return total;
}

function truncateLine(text, maxUnits) {
  let out = "";
  let units = 0;
  const limit = maxUnits - 1.2;
  for (const ch of text) {
    const w = charUnit(ch);
    if (units + w > limit) {
      break;
    }
    out += ch;
    units += w;
  }
  return `${out.replace(/[\s,.-]+$/, "")}...`;
}

function wrapTwoLines(rawText, maxUnits = 24.8) {
  const text = sanitizeCopy(rawText);
  if (!text) {
    return ["설명이 아직 작성되지 않았습니다.", ""];
  }
  if (measureUnits(text) <= maxUnits) {
    return [text, ""];
  }

  const words = text.split(/\s+/);
  let line1 = "";
  let index = 0;

  while (index < words.length) {
    const candidate = line1 ? `${line1} ${words[index]}` : words[index];
    if (measureUnits(candidate) <= maxUnits) {
      line1 = candidate;
      index += 1;
    } else if (!line1) {
      line1 = truncateLine(words[index], maxUnits);
      index += 1;
      break;
    } else {
      break;
    }
  }

  const remaining = words.slice(index).join(" ").trim();
  if (!remaining) {
    return [line1, ""];
  }
  if (measureUnits(remaining) <= maxUnits) {
    return [line1, remaining];
  }

  const remWords = remaining.split(/\s+/);
  let line2 = "";
  for (const word of remWords) {
    const candidate = line2 ? `${line2} ${word}` : word;
    if (measureUnits(candidate) <= maxUnits - 1.2) {
      line2 = candidate;
    } else {
      break;
    }
  }

  if (!line2) {
    return [line1, truncateLine(remaining, maxUnits)];
  }
  return [line1, `${line2.replace(/[\s,.-]+$/, "")}...`];
}

function formatHostname(rawUrl) {
  if (!rawUrl) {
    return null;
  }
  try {
    const normalized = rawUrl.startsWith("http") ? rawUrl : `https://${rawUrl}`;
    const parsed = new URL(normalized);
    return parsed.hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

function normalizeUrl(rawUrl) {
  if (!rawUrl) {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return null;
  }
  return trimmed.startsWith("http") ? trimmed : `https://${trimmed}`;
}

function formatRepoLabel(name) {
  const mapped = REPO_LABEL_DISPLAY[name.toLowerCase()];
  if (mapped) {
    return mapped;
  }
  if (/[A-Z]/.test(name)) {
    return name;
  }
  if (name.includes("-")) {
    return name
      .split("-")
      .filter(Boolean)
      .map((part) => part[0].toUpperCase() + part.slice(1))
      .join(" ");
  }
  return name;
}

function formatTopic(topic) {
  const lower = topic.toLowerCase();
  if (TOPIC_DISPLAY[lower]) {
    return TOPIC_DISPLAY[lower];
  }
  return lower
    .split("-")
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}

function detectOwner() {
  const argIndex = process.argv.indexOf("--owner");
  if (argIndex !== -1 && process.argv[argIndex + 1]) {
    return process.argv[argIndex + 1];
  }
  if (process.env.GITHUB_REPOSITORY_OWNER) {
    return process.env.GITHUB_REPOSITORY_OWNER;
  }
  if (process.env.GITHUB_ACTOR) {
    return process.env.GITHUB_ACTOR;
  }
  const remoteUrl = execFileSync("git", ["remote", "get-url", "origin"], {
    cwd: ROOT,
    encoding: "utf8",
  }).trim();
  const match = remoteUrl.match(/github\.com[:/]([^/]+)\//);
  if (!match) {
    throw new Error("Could not determine repository owner");
  }
  return match[1];
}

async function graphqlRequest(query, variables) {
  const token = process.env.PROFILE_TOKEN || process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) {
    const response = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "profile-svg-generator",
      },
      body: JSON.stringify({ query, variables }),
    });
    if (!response.ok) {
      throw new Error(`GitHub GraphQL error: ${response.status}`);
    }
    const payload = await response.json();
    if (payload.errors?.length) {
      throw new Error(payload.errors.map((e) => e.message).join("; "));
    }
    return payload.data;
  }

  const args = ["api", "graphql", "-f", `query=${query}`];
  for (const [key, value] of Object.entries(variables)) {
    if (value !== null && value !== undefined) {
      args.push("-f", `${key}=${value}`);
    }
  }
  const raw = execFileSync("gh", args, { encoding: "utf8" });
  const payload = JSON.parse(raw);
  if (payload.errors?.length) {
    throw new Error(payload.errors.map((e) => e.message).join("; "));
  }
  return payload.data;
}

async function fetchGitHubProfile(owner) {
  const overviewData = await graphqlRequest(OVERVIEW_QUERY, { login: owner });
  const user = overviewData.user;

  const allRepos = [];
  let cursor = null;
  let totalRepoCount = 0;

  while (true) {
    const pageData = await graphqlRequest(REPOS_PAGE_QUERY, { login: owner, after: cursor });
    const connection = pageData.user.repositories;
    totalRepoCount = connection.totalCount;
    allRepos.push(...connection.nodes);
    if (!connection.pageInfo.hasNextPage || !connection.pageInfo.endCursor) {
      break;
    }
    cursor = connection.pageInfo.endCursor;
  }

  return {
    owner,
    websiteUrl: user.websiteUrl,
    contributionsCollection: user.contributionsCollection,
    pinnedItems: user.pinnedItems.nodes.filter(Boolean),
    totalRepoCount,
    repositories: allRepos,
  };
}

function buildCardMeta(repo) {
  const rawLangs = (repo.languages?.edges || []).map((edge) => edge.node.name);
  const coreLangs = rawLangs.filter((name) => !NON_CORE_LANGS.has(name));
  const pickedLangs = (coreLangs.length ? coreLangs : rawLangs).slice(0, 3);
  if (!pickedLangs.length && repo.primaryLanguage?.name) {
    pickedLangs.push(repo.primaryLanguage.name);
  }
  const stackItems = [...pickedLangs];
  if (stackItems.length < 2) {
    const topics = (repo.repositoryTopics?.nodes || []).map((item) => formatTopic(item.topic.name));
    for (const topic of topics) {
      if (stackItems.length >= 3) {
        break;
      }
      if (!stackItems.some((existing) => existing.toLowerCase() === topic.toLowerCase())) {
        stackItems.push(topic);
      }
    }
  }
  return stackItems.length ? stackItems.join(", ") : "Repository";
}

function buildActionPills(profile) {
  const pills = [];
  const seenHosts = new Set();

  const siteUrl = normalizeUrl(profile.websiteUrl);
  const siteHost = formatHostname(siteUrl);
  if (siteUrl && siteHost) {
    seenHosts.add(siteHost);
    pills.push({
      label: siteHost,
      url: siteUrl,
      primary: true,
    });
  }

  const customLiveRepos = profile.repositories.filter((repo) => {
    if (repo.isArchived || repo.name.toLowerCase() === profile.owner.toLowerCase()) {
      return false;
    }
    const host = formatHostname(repo.homepageUrl);
    if (!host || seenHosts.has(host)) {
      return false;
    }
    return !host.endsWith(".vercel.app") && !host.endsWith(".netlify.app") && !host.endsWith(".github.io");
  });

  for (const repo of customLiveRepos) {
    if (pills.length >= 4) {
      break;
    }
    const url = normalizeUrl(repo.homepageUrl);
    const host = formatHostname(url);
    if (!url || !host || seenHosts.has(host)) {
      continue;
    }
    seenHosts.add(host);
    pills.push({
      label: formatRepoLabel(repo.name),
      url,
      primary: pills.length === 0,
    });
  }

  if (pills.length < 3) {
    pills.push({
      label: "GitHub",
      url: `https://github.com/${profile.owner}?tab=repositories`,
      primary: pills.length === 0,
    });
  }

  return pills.map((pill, idx) => ({
    ...pill,
    slot: idx + 1,
    width: Math.max(126, Math.round(measureUnits(pill.label) * 14 + 62)),
  }));
}

function buildSkillPills(profile) {
  const repoByName = new Map(
    profile.repositories
      .filter((repo) => !repo.isArchived)
      .map((repo) => [repo.name.toLowerCase(), repo])
  );

  return SKILL_REPOS.map((name, idx) => {
    const repo = repoByName.get(name.toLowerCase());
    const label = repo ? repo.name : name;
    return {
      label,
      url: repo ? repo.url : `https://github.com/${profile.owner}/${name}`,
      primary: false,
      slot: idx + 1,
      width: Math.max(126, Math.round(measureUnits(label) * 14 + 62)),
    };
  });
}

function summarizeProfile(profile) {
  const calendar = profile.contributionsCollection.contributionCalendar;
  const weeks = calendar.weeks;
  const allDays = weeks.flatMap((week) => week.contributionDays);
  const activeDays = allDays.filter((day) => day.contributionCount > 0).length;

  let bestStreak = 0;
  let running = 0;
  for (const day of allDays) {
    if (day.contributionCount > 0) {
      running += 1;
      if (running > bestStreak) {
        bestStreak = running;
      }
    } else {
      running = 0;
    }
  }

  const langBytes = new Map();
  const topicCounts = new Map();
  const recentLangSet = [];

  const activeRepos = profile.repositories.filter(
    (repo) => !repo.isArchived && repo.name.toLowerCase() !== profile.owner.toLowerCase()
  );

  for (const repo of profile.repositories) {
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node.name;
      langBytes.set(name, (langBytes.get(name) || 0) + edge.size);
    }
    for (const item of repo.repositoryTopics?.nodes || []) {
      const topic = item.topic.name.toLowerCase();
      topicCounts.set(topic, (topicCounts.get(topic) || 0) + 1);
    }
  }

  for (const repo of activeRepos.slice(0, 20)) {
    const primary = repo.primaryLanguage?.name;
    if (primary && !NON_CORE_LANGS.has(primary) && !recentLangSet.includes(primary)) {
      recentLangSet.push(primary);
    }
    if (recentLangSet.length >= 5) {
      break;
    }
  }

  const langNamesLower = new Set(recentLangSet.map((name) => name.toLowerCase()));
  const topTopics = [...topicCounts.entries()]
    .filter(([topic]) => !langNamesLower.has(topic))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([topic]) => formatTopic(topic))
    .filter((label, idx, arr) => arr.indexOf(label) === idx)
    .slice(0, 5);

  const totalBytes = [...langBytes.values()].reduce((acc, n) => acc + n, 0) || 1;
  const sortedLangs = [...langBytes.entries()].sort((a, b) => b[1] - a[1]);
  const topFive = sortedLangs.slice(0, 5);
  const otherBytes = sortedLangs.slice(5).reduce((acc, [, size]) => acc + size, 0);

  const languages = topFive.map(([name, size]) => ({
    name,
    ratio: size / totalBytes,
    percent: ((size / totalBytes) * 100).toFixed(1),
  }));
  if (otherBytes > 0) {
    languages.push({
      name: "기타",
      ratio: otherBytes / totalBytes,
      percent: ((otherBytes / totalBytes) * 100).toFixed(1),
    });
  }

  const featured = [];
  const featuredNames = new Set();
  for (const repo of profile.pinnedItems) {
    if (featured.length >= 6) {
      break;
    }
    featured.push(repo);
    featuredNames.add(repo.name.toLowerCase());
  }
  for (const repo of activeRepos) {
    if (featured.length >= 6) {
      break;
    }
    if (!featuredNames.has(repo.name.toLowerCase())) {
      featured.push(repo);
      featuredNames.add(repo.name.toLowerCase());
    }
  }

  const featuredCards = featured.map((repo, idx) => {
    const [line1, line2] = wrapTwoLines(repo.description || "");
    const primaryLang = repo.primaryLanguage?.name || "";
    return {
      slot: idx + 1,
      name: repo.name,
      url: repo.url,
      line1,
      line2,
      stack: buildCardMeta(repo),
      stars: repo.stargazerCount || 0,
      homepageHost: formatHostname(repo.homepageUrl),
      langColor: LANGUAGE_TONES[primaryLang] || { light: "#2D74E8", dark: "#5B9BFF" },
    };
  });

  const recentOtherRepos = activeRepos
    .filter((repo) => !featuredNames.has(repo.name.toLowerCase()))
    .slice(0, 6)
    .map((repo) => ({ name: repo.name, url: repo.url }));

  const totalStars = profile.repositories.reduce((sum, repo) => sum + (repo.stargazerCount || 0), 0);
  const recentWeeks = weeks.slice(-26);
  const lastDate = allDays[allDays.length - 1]?.date || new Date().toISOString().slice(0, 10);

  return {
    owner: profile.owner,
    totalContributions: calendar.totalContributions,
    repoCount: profile.totalRepoCount,
    totalStars,
    activeDays,
    bestStreak,
    recentWeeks,
    lastDate,
    languages,
    recentLanguages: recentLangSet.length ? recentLangSet : languages.slice(0, 5).map((l) => l.name),
    topTopics,
    actionPills: buildActionPills(profile),
    skillPills: buildSkillPills(profile),
    featuredCards,
    recentOtherRepos,
  };
}

function formatKoreanDate(isoDate) {
  const [year, month, day] = isoDate.split("-").map((part) => Number(part));
  return `${year}년 ${month}월 ${day}일 기준`;
}

function fitCommaList(items, maxUnits) {
  const out = [];
  for (const item of items) {
    const candidate = out.length ? `${out.join(", ")}, ${item}` : item;
    if (measureUnits(candidate) <= maxUnits) {
      out.push(item);
    } else if (!out.length) {
      out.push(truncateLine(item, maxUnits));
      break;
    } else {
      break;
    }
  }
  return out.join(", ");
}

function renderActionPill(pill, themeName) {
  const theme = THEMES[themeName];
  const fill = pill.primary ? theme.primaryBg : theme.surface;
  const stroke = pill.primary ? "none" : theme.border;
  const textColor = pill.primary ? theme.primaryInk : theme.ink;
  const arrowColor = pill.primary ? theme.primaryInk : theme.muted;
  const width = pill.width;
  const height = 44;
  const labelX = Math.round(width / 2) - 8;
  const arrowX = width - 27;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" role="img" aria-label="${escapeXml(pill.label)}">
  <style>
    .label { font-family: ${FONT_STACK}; font-size: 14px; font-weight: 600; font-variant-numeric: proportional-nums; }
  </style>
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="21.5" fill="${fill}" stroke="${stroke}" stroke-width="1"/>
  <text x="${labelX}" y="27" text-anchor="middle" fill="${textColor}" class="label">${escapeXml(pill.label)}</text>
  <path d="M${arrowX} 25.5L${arrowX + 7} 18.5M${arrowX + 1.5} 18.5H${arrowX + 7}V24" stroke="${arrowColor}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;
}

function renderSkillsLabel(themeName) {
  const theme = THEMES[themeName];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="62" height="44" viewBox="0 0 62 44" fill="none" role="img" aria-label="만든 스킬">
  <style>
    .label { font-family: ${FONT_STACK}; font-size: 12.5px; font-weight: 600; font-variant-numeric: proportional-nums; }
  </style>
  <text x="2" y="26.5" fill="${theme.subtle}" class="label">만든 스킬</text>
</svg>
`;
}

function renderProjectCard(card, themeName) {
  const theme = THEMES[themeName];
  const dotColor = card.langColor[themeName];
  const showStars = card.stars > 0;
  const starDigits = String(card.stars).length;
  const starX = 384 - starDigits * 7 - 15;
  const rightMeta = showStars
    ? `<g transform="translate(${starX}, 126)">
    <path d="M5.5 0.9L6.95 3.84L10.2 4.31L7.85 6.6L8.4 9.83L5.5 8.31L2.6 9.83L3.15 6.6L0.8 4.31L4.05 3.84L5.5 0.9Z" fill="${theme.subtle}"/>
  </g>
  <text x="384" y="136" text-anchor="end" fill="${theme.muted}" class="meta">${card.stars}</text>`
    : card.homepageHost
      ? `<text x="384" y="136" text-anchor="end" fill="${theme.subtle}" class="meta">${escapeXml(card.homepageHost)}</text>`
      : "";

  const secondLine = card.line2
    ? `\n  <text x="28" y="99" fill="${theme.muted}" class="desc">${escapeXml(card.line2)}</text>`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="412" height="168" viewBox="0 0 412 168" fill="none" role="img" aria-label="${escapeXml(card.name)}">
  <style>
    .title { font-family: ${FONT_STACK}; font-size: 17.5px; font-weight: 700; letter-spacing: -0.025em; font-variant-numeric: proportional-nums; }
    .desc { font-family: ${FONT_STACK}; font-size: 13.5px; font-weight: 400; font-variant-numeric: proportional-nums; }
    .meta { font-family: ${FONT_STACK}; font-size: 12px; font-weight: 500; font-variant-numeric: proportional-nums; }
  </style>
  <rect x="4.5" y="5.5" width="403" height="157" rx="19.5" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
  <text x="28" y="44" fill="${theme.ink}" class="title">${escapeXml(card.name)}</text>
  <path d="M375 40L383 32M376.5 32H383V38.5" stroke="${theme.subtle}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="28" y="77" fill="${theme.muted}" class="desc">${escapeXml(card.line1)}</text>${secondLine}
  <circle cx="32" cy="131.5" r="4" fill="${dotColor}"/>
  <text x="43" y="136" fill="${theme.subtle}" class="meta">${escapeXml(card.stack)}</text>
  ${rightMeta}
</svg>
`;
}

function levelIndex(level) {
  switch (level) {
    case "FIRST_QUARTILE":
      return 1;
    case "SECOND_QUARTILE":
      return 2;
    case "THIRD_QUARTILE":
      return 3;
    case "FOURTH_QUARTILE":
      return 4;
    default:
      return 0;
  }
}

function renderActivityCard(summary, themeName) {
  const theme = THEMES[themeName];
  const cells = [];

  summary.recentWeeks.forEach((week, colIndex) => {
    const x = 28 + colIndex * 13.7;
    week.contributionDays.forEach((day, rowIndex) => {
      const y = 103 + rowIndex * 14;
      const fill = theme.heat[levelIndex(day.contributionLevel)];
      cells.push(`<rect x="${x.toFixed(1)}" y="${y}" width="11" height="11" rx="3" fill="${fill}"/>`);
    });
  });

  const legendSwatches = theme.heat
    .map((color, idx) => `<rect x="${298 + idx * 11}" y="208" width="8" height="8" rx="2" fill="${color}"/>`)
    .join("\n  ");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="412" height="236" viewBox="0 0 412 236" fill="none" role="img" aria-label="최근 1년 활동">
  <style>
    .heading { font-family: ${FONT_STACK}; font-size: 13px; font-weight: 600; font-variant-numeric: proportional-nums; }
    .metric { font-family: ${FONT_STACK}; font-size: 32px; font-weight: 700; letter-spacing: -0.035em; font-variant-numeric: proportional-nums; }
    .sub { font-family: ${FONT_STACK}; font-size: 12px; font-weight: 500; font-variant-numeric: proportional-nums; }
    .tiny { font-family: ${FONT_STACK}; font-size: 11px; font-weight: 500; font-variant-numeric: proportional-nums; }
  </style>
  <rect x="4.5" y="5.5" width="403" height="225" rx="19.5" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
  <text x="28" y="39" fill="${theme.muted}" class="heading">최근 1년 기여</text>
  <text x="384" y="39" text-anchor="end" fill="${theme.subtle}" class="sub">최근 26주</text>
  <text x="28" y="80" fill="${theme.ink}" class="metric">${summary.totalContributions.toLocaleString("en-US")}</text>
  <text x="384" y="64" text-anchor="end" fill="${theme.muted}" class="sub">공개 저장소 ${summary.repoCount}개</text>
  <text x="384" y="81" text-anchor="end" fill="${theme.subtle}" class="sub">활동 ${summary.activeDays}일, 최장 연속 ${summary.bestStreak}일</text>
  ${cells.join("\n  ")}
  <text x="28" y="216" fill="${theme.subtle}" class="tiny">${escapeXml(formatKoreanDate(summary.lastDate))}</text>
  <text x="291" y="216" text-anchor="end" fill="${theme.subtle}" class="tiny">적음</text>
  ${legendSwatches}
  <text x="384" y="216" text-anchor="end" fill="${theme.subtle}" class="tiny">많음</text>
</svg>
`;
}

function renderLanguagesCard(summary, themeName) {
  const theme = THEMES[themeName];
  const barX = 28;
  const barY = 55;
  const barWidth = 356;
  const barHeight = 10;
  const gap = 2;
  const count = summary.languages.length;
  const usableWidth = barWidth - gap * Math.max(0, count - 1);

  let cursorX = barX;
  const segments = summary.languages.map((lang, idx) => {
    const isLast = idx === count - 1;
    const rawW = isLast ? barX + barWidth - cursorX : Math.max(8, Math.round(usableWidth * lang.ratio));
    const width = Math.max(4, Math.min(rawW, barX + barWidth - cursorX));
    const fill = theme.langColors[idx % theme.langColors.length];
    const rect = `<rect x="${cursorX}" y="${barY}" width="${width}" height="${barHeight}" fill="${fill}"/>`;
    cursorX += width + gap;
    return rect;
  });

  const legendItems = summary.languages.map((lang, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const xStart = col === 0 ? 28 : 218;
    const xEnd = col === 0 ? 190 : 384;
    const y = 91 + row * 24;
    const fill = theme.langColors[idx % theme.langColors.length];
    return `<circle cx="${xStart + 4}" cy="${y - 4}" r="4" fill="${fill}"/>
  <text x="${xStart + 15}" y="${y}" fill="${theme.ink}" class="item">${escapeXml(lang.name)}</text>
  <text x="${xEnd}" y="${y}" text-anchor="end" fill="${theme.muted}" class="pct">${lang.percent}%</text>`;
  });

  const recentLangLine = fitCommaList(summary.recentLanguages, 22.5);
  const topicsLabel = summary.topTopics.length ? "주요 토픽" : "저장소 합계";
  const topicsLine = summary.topTopics.length
    ? fitCommaList(summary.topTopics, 22.5)
    : `공개 저장소 ${summary.repoCount}개, 받은 별 ${summary.totalStars}개`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="412" height="236" viewBox="0 0 412 236" fill="none" role="img" aria-label="주력 언어와 최근 기술">
  <style>
    .heading { font-family: ${FONT_STACK}; font-size: 13px; font-weight: 600; font-variant-numeric: proportional-nums; }
    .sub { font-family: ${FONT_STACK}; font-size: 12px; font-weight: 500; font-variant-numeric: proportional-nums; }
    .item { font-family: ${FONT_STACK}; font-size: 12.5px; font-weight: 500; font-variant-numeric: proportional-nums; }
    .pct { font-family: ${FONT_STACK}; font-size: 12.5px; font-weight: 600; letter-spacing: -0.025em; font-variant-numeric: proportional-nums; }
    .stackLabel { font-family: ${FONT_STACK}; font-size: 12px; font-weight: 600; font-variant-numeric: proportional-nums; }
    .stackVal { font-family: ${FONT_STACK}; font-size: 12px; font-weight: 400; font-variant-numeric: proportional-nums; }
  </style>
  <defs>
    <clipPath id="lang-bar-clip-${themeName}">
      <rect x="${barX}" y="${barY}" width="${barWidth}" height="${barHeight}" rx="5"/>
    </clipPath>
  </defs>
  <rect x="4.5" y="5.5" width="403" height="225" rx="19.5" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
  <text x="28" y="39" fill="${theme.muted}" class="heading">주력 언어</text>
  <text x="384" y="39" text-anchor="end" fill="${theme.subtle}" class="sub">공개 저장소 기준</text>
  <rect x="${barX}" y="${barY}" width="${barWidth}" height="${barHeight}" rx="5" fill="${theme.track}"/>
  <g clip-path="url(#lang-bar-clip-${themeName})">
    ${segments.join("\n    ")}
  </g>
  ${legendItems.join("\n  ")}
  <line x1="28" y1="159" x2="384" y2="159" stroke="${theme.border}" stroke-width="1"/>
  <text x="28" y="185" fill="${theme.muted}" class="stackLabel">최근 언어</text>
  <text x="100" y="185" fill="${theme.ink}" class="stackVal">${escapeXml(recentLangLine)}</text>
  <text x="28" y="208" fill="${theme.muted}" class="stackLabel">${escapeXml(topicsLabel)}</text>
  <text x="100" y="208" fill="${theme.ink}" class="stackVal">${escapeXml(topicsLine)}</text>
</svg>
`;
}

function renderReadme(summary) {
  const pillHtml = summary.actionPills
    .map(
      (pill) =>
        `<a href="${escapeXml(pill.url)}"><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/pill-${pill.slot}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./assets/pill-${pill.slot}-light.svg"><img alt="${escapeXml(pill.label)}" src="./assets/pill-${pill.slot}-light.svg" height="44"></picture></a>`
    )
    .join("\n");

  const skillPillsHtml = summary.skillPills
    .map(
      (pill) =>
        `<a href="${escapeXml(pill.url)}"><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/skill-${pill.slot}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./assets/skill-${pill.slot}-light.svg"><img alt="${escapeXml(pill.label)}" src="./assets/skill-${pill.slot}-light.svg" height="44"></picture></a>`
    )
    .join("\n");

  const skillSectionHtml = summary.skillPills.length
    ? `\n<p align="center">\n<picture><source media="(prefers-color-scheme: dark)" srcset="./assets/skills-label-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./assets/skills-label-light.svg"><img alt="만든 스킬" src="./assets/skills-label-light.svg" height="44"></picture>\n${skillPillsHtml}\n</p>\n`
    : "";

  const cardsHtml = summary.featuredCards
    .map(
      (card) =>
        `<a href="${escapeXml(card.url)}"><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/card-${card.slot}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./assets/card-${card.slot}-light.svg"><img alt="${escapeXml(card.name)}" src="./assets/card-${card.slot}-light.svg" width="49.5%"></picture></a>`
    )
    .join("");

  const recentLinks = summary.recentOtherRepos
    .map((repo) => `<a href="${escapeXml(repo.url)}">${escapeXml(repo.name)}</a>`)
    .join(", ");

  const allReposUrl = `https://github.com/${summary.owner}?tab=repositories`;

  return `<div align="center">

<picture><source media="(prefers-color-scheme: dark)" srcset="./assets/hero-dark.png"><source media="(prefers-color-scheme: light)" srcset="./assets/hero-light.png"><img alt="YLDST 작고 단단한 도구를 AI와 만들고 다듬습니다" src="./assets/hero-light.png" width="100%"></picture>

<p align="center">
${pillHtml}
</p>
${skillSectionHtml}
</div>

### 주요 프로젝트

<p align="center">${cardsHtml}</p>

<p align="center">
  <sub>최근 작업: ${recentLinks} &nbsp; <a href="${escapeXml(allReposUrl)}">저장소 전체 보기</a></sub>
</p>

### 활동과 기술

<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/activity-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./assets/activity-light.svg"><img alt="최근 1년 활동" src="./assets/activity-light.svg" width="49.5%"></picture><picture><source media="(prefers-color-scheme: dark)" srcset="./assets/languages-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./assets/languages-light.svg"><img alt="주력 언어와 최근 기술" src="./assets/languages-light.svg" width="49.5%"></picture></p>
`;
}

function assertCleanSvg(name, content) {
  if (!content.startsWith("<svg ") || !content.trim().endsWith("</svg>")) {
    throw new Error(`Invalid SVG envelope in ${name}`);
  }
  const forbidden = [
    ["interpunct", new RegExp("[\\u00b7\\u2022\\u30fb\\u2219\\u2027]")],
    ["fixed-width-font", new RegExp(["mono" + "space", "JetBrains", "Fira Code"].join("|"), "i")],
    ["elevation-filter", new RegExp(["feDrop" + "Shadow", "box-" + "shadow", "drop-" + "shadow"].join("|"), "i")],
    ["external-url", /https?:\/\/(?!www\.w3\.org\/2000\/svg)/],
  ];
  for (const [label, pattern] of forbidden) {
    if (pattern.test(content)) {
      throw new Error(`Rule violation (${label}) detected in ${name}`);
    }
  }
}

function cleanupOldGeneratedSvgs(keepNames) {
  const existing = readdirSync(ASSETS_DIR);
  for (const file of existing) {
    if (file.endsWith(".svg") && !keepNames.has(file)) {
      unlinkSync(join(ASSETS_DIR, file));
    }
  }
}

function runSelfTest() {
  const sampleWeeks = Array.from({ length: 26 }, (_, weekIdx) => ({
    contributionDays: Array.from({ length: 7 }, (_, dayIdx) => ({
      date: "2026-12-26",
      contributionCount: (weekIdx + dayIdx) % 5,
      contributionLevel: ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"][
        (weekIdx + dayIdx) % 5
      ],
    })),
  }));

  const sampleProfile = {
    owner: "sample-owner",
    websiteUrl: "https://example.dev",
    contributionsCollection: {
      contributionCalendar: {
        totalContributions: 853,
        weeks: sampleWeeks,
      },
    },
    pinnedItems: [
      {
        name: "sample-bilingual",
        description: "한글 설명이 앞에 있고 영문이 뒤에 붙는 저장소 \u00b7 English subtitle that should be stripped",
        url: "https://github.com/sample-owner/sample-bilingual",
        homepageUrl: "https://demo.example.dev",
        stargazerCount: 4,
        isArchived: false,
        pushedAt: "2026-12-26T00:00:00Z",
        primaryLanguage: { name: "Go" },
        languages: { edges: [{ size: 1000, node: { name: "Go" } }] },
        repositoryTopics: { nodes: [{ topic: { name: "agent-skills" } }] },
      },
    ],
    totalRepoCount: 60,
    repositories: [
      {
        name: "sample-bilingual",
        description: "한글 설명이 앞에 있고 영문이 뒤에 붙는 저장소 \u00b7 English subtitle that should be stripped",
        url: "https://github.com/sample-owner/sample-bilingual",
        homepageUrl: "https://demo.example.dev",
        stargazerCount: 4,
        isArchived: false,
        pushedAt: "2026-12-26T00:00:00Z",
        primaryLanguage: { name: "Go" },
        languages: { edges: [{ size: 1000, node: { name: "Go" } }] },
        repositoryTopics: { nodes: [{ topic: { name: "agent-skills" } }, { topic: { name: "gpui" } }] },
      },
      {
        name: "second-app",
        description: "A long English description that wraps cleanly across two lines without overflowing the right edge of the card container.",
        url: "https://github.com/sample-owner/second-app",
        homepageUrl: "https://app.example.dev",
        stargazerCount: 0,
        isArchived: false,
        pushedAt: "2026-12-25T00:00:00Z",
        primaryLanguage: { name: "Rust" },
        languages: { edges: [{ size: 2000, node: { name: "Rust" } }] },
        repositoryTopics: { nodes: [{ topic: { name: "desktop-app" } }] },
      },
      {
        name: "hentaichan",
        description: "Cross-platform viewer",
        url: "https://github.com/sample-owner/hentaichan",
        homepageUrl: "https://third.example.dev",
        stargazerCount: 1,
        isArchived: false,
        pushedAt: "2026-12-24T00:00:00Z",
        primaryLanguage: { name: "Kotlin" },
        languages: { edges: [{ size: 1500, node: { name: "Kotlin" } }] },
        repositoryTopics: { nodes: [{ topic: { name: "cross-platform" } }] },
      },
    ],
  };

  const summary = summarizeProfile(sampleProfile);
  if (summary.featuredCards[0].line1.includes("\u00b7") || summary.featuredCards[0].line2.includes("English")) {
    throw new Error("Bilingual middot strip test failed");
  }
  if (summary.actionPills.length !== 4) {
    throw new Error("Action pill generation count mismatch");
  }
  if (summary.actionPills[3].label !== "HentaiChan") {
    throw new Error("Mapped action pill label mismatch");
  }
  if (
    summary.skillPills.length !== SKILL_REPOS.length ||
    summary.skillPills[0].label !== "design-pro" ||
    summary.skillPills[1].label !== "dsh-tools"
  ) {
    throw new Error("Skill pill generation mismatch");
  }

  for (const themeName of ["light", "dark"]) {
    for (const pill of summary.actionPills) {
      assertCleanSvg(`pill-${pill.slot}-${themeName}`, renderActionPill(pill, themeName));
    }
    if (summary.skillPills.length) {
      assertCleanSvg(`skills-label-${themeName}`, renderSkillsLabel(themeName));
      for (const pill of summary.skillPills) {
        assertCleanSvg(`skill-${pill.slot}-${themeName}`, renderActionPill(pill, themeName));
      }
    }
    for (const card of summary.featuredCards) {
      assertCleanSvg(`card-${card.slot}-${themeName}`, renderProjectCard(card, themeName));
    }
    assertCleanSvg(`activity-${themeName}`, renderActivityCard(summary, themeName));
    assertCleanSvg(`languages-${themeName}`, renderLanguagesCard(summary, themeName));
  }

  const readme = renderReadme(summary);
  if (
    !readme.includes("card-1-dark.svg") ||
    !readme.includes("pill-1-dark.svg") ||
    !readme.includes("pill-4-dark.svg") ||
    !readme.includes("skills-label-dark.svg") ||
    !readme.includes("skill-1-dark.svg") ||
    !readme.includes("skill-2-dark.svg")
  ) {
    throw new Error("README template assertion failed");
  }

  console.log("self-test passed: dynamic generator, wrapping, and SVG checks are valid");
}

async function main() {
  if (process.argv.includes("--self-test")) {
    runSelfTest();
    return;
  }

  const owner = detectOwner();
  const profile = await fetchGitHubProfile(owner);
  const summary = summarizeProfile(profile);

  mkdirSync(ASSETS_DIR, { recursive: true });

  const outputs = [];
  for (const themeName of ["light", "dark"]) {
    for (const pill of summary.actionPills) {
      outputs.push([`pill-${pill.slot}-${themeName}.svg`, renderActionPill(pill, themeName)]);
    }
    if (summary.skillPills.length) {
      outputs.push([`skills-label-${themeName}.svg`, renderSkillsLabel(themeName)]);
      for (const pill of summary.skillPills) {
        outputs.push([`skill-${pill.slot}-${themeName}.svg`, renderActionPill(pill, themeName)]);
      }
    }
    for (const card of summary.featuredCards) {
      outputs.push([`card-${card.slot}-${themeName}.svg`, renderProjectCard(card, themeName)]);
    }
    outputs.push([`activity-${themeName}.svg`, renderActivityCard(summary, themeName)]);
    outputs.push([`languages-${themeName}.svg`, renderLanguagesCard(summary, themeName)]);
  }

  const keepNames = new Set(outputs.map(([filename]) => filename));
  for (const [filename, content] of outputs) {
    assertCleanSvg(filename, content);
    writeFileSync(join(ASSETS_DIR, filename), content, "utf8");
  }
  cleanupOldGeneratedSvgs(keepNames);

  const readmeContent = renderReadme(summary);
  writeFileSync(README_PATH, readmeContent, "utf8");

  console.log(`Generated ${outputs.length} SVG assets and updated README.md (${summary.repoCount} repos scanned)`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
