import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ASSETS_DIR = join(ROOT, "assets");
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

const FEATURED_PROJECTS = [
  {
    slug: "smoothcap",
    repo: "SmoothCap",
    title: "SmoothCap",
    line1: "60에서 240Hz 고주사율 게임 화면을",
    line2: "끊김 없이 기록하는 네이티브 녹화 앱",
    stack: "Rust, GPUI, Cross-platform",
    langColor: { light: "#2D74E8", dark: "#5B9BFF" },
    badgeText: null,
  },
  {
    slug: "velocity-studio",
    repo: "velocity-studio",
    title: "Velocity Studio",
    line1: "속도 곡선과 비트 싱크 편집에 맞춘",
    line2: "Apple Silicon 네이티브 영상 편집기",
    stack: "Rust, GPUI, FFmpeg",
    langColor: { light: "#2D74E8", dark: "#5B9BFF" },
    badgeText: "Apple Silicon",
  },
  {
    slug: "cove-design",
    repo: "cove-design",
    title: "Cove Design",
    line1: "그림자 없는 무광 표면과 Base UI로 구성한",
    line2: "라이브 웹 디자인 시스템과 에이전트 스펙",
    stack: "TypeScript, Base UI, Motion",
    langColor: { light: "#1F2430", dark: "#DCE2F0" },
    badgeText: "cove.design.yldst.com",
  },
  {
    slug: "planabot",
    repo: "planabot",
    title: "planabot",
    line1: "링크 추적 인자를 정리하고 일정과 장기 기억을",
    line2: "함께 다루는 Rust와 TypeScript 텔레그램 봇",
    stack: "Rust, TypeScript, OpenRouter",
    langColor: { light: "#2F9485", dark: "#4EC2AE" },
    badgeText: null,
  },
  {
    slug: "pixframe",
    repo: "Pixframe",
    title: "Pixframe",
    line1: "사진의 EXIF 촬영 정보를 읽어 폴라로이드와",
    line2: "필름 스트립 프레임을 입히는 웹 앱",
    stack: "TypeScript, React, EXIF",
    langColor: { light: "#1F2430", dark: "#DCE2F0" },
    badgeText: "pixframe.app",
  },
  {
    slug: "veil",
    repo: "veil",
    title: "veil",
    line1: "이미지로 된 PDF에 Apple Vision OCR로",
    line2: "오프라인 텍스트 레이어를 입히는 macOS 앱",
    stack: "TypeScript, Electron, Apple Vision",
    langColor: { light: "#C58E2E", dark: "#DEB056" },
    badgeText: null,
  },
];

const ACTION_PILLS = [
  { slug: "site", label: "yldst.dev", width: 140, primary: true },
  { slug: "cove", label: "Cove Design", width: 158, primary: false },
  { slug: "pixframe", label: "Pixframe", width: 134, primary: false },
];

const GRAPHQL_QUERY = `
query($login: String!) {
  user(login: $login) {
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
    repositories(first: 100, privacy: PUBLIC, isFork: false) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 5, orderBy: {field: SIZE, direction: DESC}) {
          edges {
            size
            node {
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

async function fetchGitHubProfile(owner) {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) {
    const response = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "profile-svg-generator",
      },
      body: JSON.stringify({ query: GRAPHQL_QUERY, variables: { login: owner } }),
    });
    if (!response.ok) {
      throw new Error(`GitHub GraphQL error: ${response.status}`);
    }
    const payload = await response.json();
    if (payload.errors?.length) {
      throw new Error(payload.errors.map((e) => e.message).join("; "));
    }
    return payload.data.user;
  }

  const raw = execFileSync(
    "gh",
    ["api", "graphql", "-f", `query=${GRAPHQL_QUERY}`, "-f", `login=${owner}`],
    { encoding: "utf8" }
  );
  const payload = JSON.parse(raw);
  if (payload.errors?.length) {
    throw new Error(payload.errors.map((e) => e.message).join("; "));
  }
  return payload.data.user;
}

function summarizeProfile(user) {
  const calendar = user.contributionsCollection.contributionCalendar;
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

  const repoNodes = user.repositories.nodes;
  const repoStars = new Map();
  const langBytes = new Map();

  for (const repo of repoNodes) {
    repoStars.set(repo.name.toLowerCase(), repo.stargazerCount);
    for (const edge of repo.languages.edges) {
      const name = edge.node.name;
      langBytes.set(name, (langBytes.get(name) || 0) + edge.size);
    }
  }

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

  const recentWeeks = weeks.slice(-26);
  const lastDate = allDays[allDays.length - 1]?.date || new Date().toISOString().slice(0, 10);

  return {
    totalContributions: calendar.totalContributions,
    repoCount: user.repositories.totalCount,
    activeDays,
    bestStreak,
    recentWeeks,
    lastDate,
    repoStars,
    languages,
  };
}

function formatKoreanDate(isoDate) {
  const [year, month, day] = isoDate.split("-").map((part) => Number(part));
  return `${year}년 ${month}월 ${day}일 기준`;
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

function renderProjectCard(project, stars, themeName) {
  const theme = THEMES[themeName];
  const dotColor = project.langColor[themeName];
  const showStars = stars > 0;
  const starDigits = String(stars).length;
  const starX = 384 - starDigits * 7 - 15;
  const starMarkup = showStars
    ? `<g transform="translate(${starX}, 126)">
    <path d="M5.5 0.9L6.95 3.84L10.2 4.31L7.85 6.6L8.4 9.83L5.5 8.31L2.6 9.83L3.15 6.6L0.8 4.31L4.05 3.84L5.5 0.9Z" fill="${theme.subtle}"/>
  </g>
  <text x="384" y="136" text-anchor="end" fill="${theme.muted}" class="meta">${stars}</text>`
    : project.badgeText
      ? `<text x="384" y="136" text-anchor="end" fill="${theme.subtle}" class="meta">${escapeXml(project.badgeText)}</text>`
      : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="412" height="168" viewBox="0 0 412 168" fill="none" role="img" aria-label="${escapeXml(project.title)}">
  <style>
    .title { font-family: ${FONT_STACK}; font-size: 17.5px; font-weight: 700; letter-spacing: -0.025em; font-variant-numeric: proportional-nums; }
    .desc { font-family: ${FONT_STACK}; font-size: 13.5px; font-weight: 400; font-variant-numeric: proportional-nums; }
    .meta { font-family: ${FONT_STACK}; font-size: 12px; font-weight: 500; font-variant-numeric: proportional-nums; }
  </style>
  <rect x="4.5" y="5.5" width="403" height="157" rx="19.5" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
  <text x="28" y="44" fill="${theme.ink}" class="title">${escapeXml(project.title)}</text>
  <path d="M375 40L383 32M376.5 32H383V38.5" stroke="${theme.subtle}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="28" y="77" fill="${theme.muted}" class="desc">${escapeXml(project.line1)}</text>
  <text x="28" y="99" fill="${theme.muted}" class="desc">${escapeXml(project.line2)}</text>
  <circle cx="32" cy="131.5" r="4" fill="${dotColor}"/>
  <text x="43" y="136" fill="${theme.subtle}" class="meta">${escapeXml(project.stack)}</text>
  ${starMarkup}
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

  return `<svg xmlns="http://www.w3.org/2000/svg" width="412" height="236" viewBox="0 0 412 236" fill="none" role="img" aria-label="주력 언어와 기술 스택">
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
  <text x="28" y="185" fill="${theme.muted}" class="stackLabel">앱과 웹</text>
  <text x="100" y="185" fill="${theme.ink}" class="stackVal">GPUI, React, Next.js, Base UI, Electron</text>
  <text x="28" y="208" fill="${theme.muted}" class="stackLabel">도구와 AI</text>
  <text x="100" y="208" fill="${theme.ink}" class="stackVal">Tokio, SQLite, Cloudflare, OpenRouter, Claude</text>
</svg>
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

  const sampleSummary = {
    totalContributions: 851,
    repoCount: 60,
    activeDays: 125,
    bestStreak: 10,
    recentWeeks: sampleWeeks,
    lastDate: "2026-12-26",
    repoStars: new Map([["planabot", 4]]),
    languages: [
      { name: "Rust", ratio: 0.323, percent: "32.3" },
      { name: "TypeScript", ratio: 0.24, percent: "24.0" },
      { name: "Java", ratio: 0.16, percent: "16.0" },
      { name: "Go", ratio: 0.112, percent: "11.2" },
      { name: "Kotlin", ratio: 0.076, percent: "7.6" },
      { name: "기타", ratio: 0.089, percent: "8.9" },
    ],
  };

  for (const themeName of ["light", "dark"]) {
    for (const pill of ACTION_PILLS) {
      assertCleanSvg(`pill-${pill.slug}-${themeName}`, renderActionPill(pill, themeName));
    }
    for (const project of FEATURED_PROJECTS) {
      assertCleanSvg(
        `card-${project.slug}-${themeName}`,
        renderProjectCard(project, sampleSummary.repoStars.get(project.repo.toLowerCase()) || 0, themeName)
      );
    }
    assertCleanSvg(`activity-${themeName}`, renderActivityCard(sampleSummary, themeName));
    assertCleanSvg(`languages-${themeName}`, renderLanguagesCard(sampleSummary, themeName));
  }
  console.log("self-test passed: all generated SVGs are valid and compliant");
}

async function main() {
  if (process.argv.includes("--self-test")) {
    runSelfTest();
    return;
  }

  const owner = detectOwner();
  const user = await fetchGitHubProfile(owner);
  const summary = summarizeProfile(user);

  mkdirSync(ASSETS_DIR, { recursive: true });

  const outputs = [];
  for (const themeName of ["light", "dark"]) {
    for (const pill of ACTION_PILLS) {
      const filename = `pill-${pill.slug}-${themeName}.svg`;
      outputs.push([filename, renderActionPill(pill, themeName)]);
    }
    for (const project of FEATURED_PROJECTS) {
      const stars = summary.repoStars.get(project.repo.toLowerCase()) || 0;
      const filename = `card-${project.slug}-${themeName}.svg`;
      outputs.push([filename, renderProjectCard(project, stars, themeName)]);
    }
    outputs.push([`activity-${themeName}.svg`, renderActivityCard(summary, themeName)]);
    outputs.push([`languages-${themeName}.svg`, renderLanguagesCard(summary, themeName)]);
  }

  for (const [filename, content] of outputs) {
    assertCleanSvg(filename, content);
    writeFileSync(join(ASSETS_DIR, filename), content, "utf8");
  }

  console.log(`Generated ${outputs.length} SVG assets in ${ASSETS_DIR}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
