/* ══════════════════════════════════════════════════════════════════════════
   FC PITCH NIGHT · application
   Vanilla JS, zero build step, offline-first.
   ══════════════════════════════════════════════════════════════════════════ */
'use strict';

(() => {
  const STORAGE_KEY = 'fcPitchNight.v1';
  const APP_VERSION = '1.0.0';
  const TOP5_LEAGUES = ['Premier League', 'La Liga', 'Serie A', 'Bundesliga', 'Ligue 1'];
  const LEAGUE_FILTERS = new Set([
    'All',
    'Top 5 Leagues',
    ...TOP5_LEAGUES,
    'Rest of World',
    'National Teams'
  ]);
  const PATTERNS = new Set(['solid', 'stripes', 'halves', 'sash', 'hoops']);
  const PEN_VALUES = new Set(['p1', 'p2']);
  const TAG_OPTIONS = ['90th Min Winner', 'Comeback', 'Clean Sheet', 'Extra Time', 'Rage Quit'];
  const ALL_TEAMS = typeof TEAMS !== 'undefined' && Array.isArray(TEAMS) ? TEAMS : [];
  const TEAM_MAP = ALL_TEAMS.reduce((map, team) => {
    map[team.id] = team;
    return map;
  }, {});
  const EMPTY_TEAM = {
    id: '__empty__',
    name: 'No team yet',
    league: 'Awaiting draw',
    country: '',
    stars: 0,
    primaryColor: '#1B2028',
    secondaryColor: '#2A323D',
    pattern: 'solid',
    initials: '?',
    logoUrl: undefined
  };

  let state = null;
  let crestSequence = 0;
  let isSpinning = false;
  let spinTimer = null;
  let storageLoadError = false;
  let warnedStorageWrite = false;
  let installPrompt = null;
  let pickerTarget = null;
  let pickerQuery = '';
  let editState = null;
  let manualDateInitialised = false;

  const draw = {
    p1TeamId: null,
    p2TeamId: null,
    vetoP1: false,
    vetoP2: false,
    p1Score: 0,
    p2Score: 0,
    pens: null,
    tags: [],
    note: '',
    justSaved: false
  };

  const manual = {
    p1TeamId: null,
    p2TeamId: null,
    p1Score: 0,
    p2Score: 0,
    pens: null,
    tags: [],
    note: '',
    date: todayInputValue()
  };

  const ui = {
    activeTab: 'draw',
    filtersOpen: true,
    teamFilter: 'all',
    teamSort: 'matches',
    historyResult: 'all',
    historySearch: ''
  };

  /* ───────────────────────────── DOM helpers ───────────────────────────── */
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  function icon(name, className = '') {
    return `<svg class="icon ${className}" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  }

  function starIcon() {
    return `<svg class="icon star-glyph" aria-hidden="true"><use href="#i-star"></use></svg>`;
  }

  function esc(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escAttr(value) {
    return esc(value);
  }

  function cleanString(value, maxLength = 100) {
    if (typeof value !== 'string') return '';
    return value.replace(/\s+/g, ' ').trim().slice(0, maxLength);
  }

  function cleanNote(value, maxLength = 280) {
    if (typeof value !== 'string') return '';
    return value
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, maxLength);
  }

  function normalizeText(value) {
    return String(value ?? '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function roundHalf(value) {
    return Math.round(value * 2) / 2;
  }

  function safeColor(value, fallback) {
    return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
  }

  function slugify(value) {
    return normalizeText(value)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || `team-${Date.now().toString(36)}`;
  }

  function initialsFromName(name) {
    const ignored = new Set(['fc', 'cf', 'sc', 'afc', 'ac', 'as', 'ss', 'ssc', 'cd', 'club', 'de', 'the']);
    const words = cleanString(name, 80)
      .split(' ')
      .filter((word) => word && !ignored.has(word.toLowerCase()));
    if (!words.length) return 'FC';
    if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
    return words.slice(0, 3).map((word) => word[0]).join('').toUpperCase();
  }

  function uid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function shuffled(list) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function plural(count, singular, pluralForm = `${singular}s`) {
    return `${count} ${count === 1 ? singular : pluralForm}`;
  }

  function todayInputValue() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function dateInputToISO(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(year, month - 1, day, 12, 0, 0, 0);
    if (
      Number.isNaN(date.getTime()) ||
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
    ) {
      return null;
    }
    return date.toISOString();
  }

  function toDateInputValue(value) {
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return todayInputValue();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  function normalizeDate(value) {
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return dateInputToISO(value);
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Date unknown';
    return date.toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  }

  function snapshotTeam(team) {
    if (!team) return null;
    return {
      id: team.id,
      name: team.name,
      league: team.league,
      country: team.country,
      stars: team.stars,
      primaryColor: team.primaryColor,
      secondaryColor: team.secondaryColor,
      pattern: team.pattern,
      initials: team.initials,
      logoUrl: team.logoUrl
    };
  }

  function getTeam(id) {
    return id ? TEAM_MAP[id] || null : null;
  }

  function teamKey(team) {
    return team?.id || normalizeText(team?.name || 'unknown');
  }

  /* ───────────────────────────── Crests ────────────────────────────────── */
  function luminance(hex) {
    const value = safeColor(hex, '#000000').slice(1);
    const channels = [0, 2, 4].map((offset) => {
      const channel = parseInt(value.slice(offset, offset + 2), 16) / 255;
      return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  }

  function crestPattern(primary, secondary, pattern) {
    switch (pattern) {
      case 'stripes': {
        let stripes = '';
        for (let i = 0; i < 7; i += 1) {
          stripes += `<rect x="${(i * 100) / 7}" y="0" width="${100 / 7 + 0.5}" height="112" fill="${i % 2 === 0 ? primary : secondary}"/>`;
        }
        return stripes;
      }
      case 'halves':
        return `<rect x="0" y="0" width="50" height="112" fill="${primary}"/><rect x="50" y="0" width="50" height="112" fill="${secondary}"/>`;
      case 'sash':
        return `<rect x="0" y="0" width="100" height="112" fill="${primary}"/><path d="M-18 94 L72 -16 L112 21 L22 131Z" fill="${secondary}"/><path d="M-18 75 L54 -16 L67 -16 L-18 94Z" fill="${primary}" opacity=".24"/>`;
      case 'hoops': {
        let hoops = '';
        for (let i = 0; i < 7; i += 1) {
          hoops += `<rect x="0" y="${i * 16}" width="100" height="16" fill="${i % 2 === 0 ? primary : secondary}"/>`;
        }
        return hoops;
      }
      case 'solid':
      default:
        return `<rect x="0" y="0" width="100" height="112" fill="${primary}"/><path d="M0 86 L100 57 V112 H0Z" fill="${secondary}" opacity=".16"/>`;
    }
  }

  function shieldSVG(team) {
    const primary = safeColor(team?.primaryColor, '#B8FF00');
    const secondary = safeColor(team?.secondaryColor, '#FFFFFF');
    const pattern = PATTERNS.has(team?.pattern) ? team.pattern : 'solid';
    const initials = (cleanString(team?.initials, 4) || initialsFromName(team?.name || 'FC')).toUpperCase();
    const id = `crest-${++crestSequence}`;
    const shieldPath = 'M50 3 L92 14 V53 C92 80 73 98 50 108 C27 98 8 80 8 53 V14 Z';
    const innerPath = 'M50 8.5 L87 18 V52 C87 75 70 92 50 101.5 C30 92 13 75 13 52 V18 Z';
    const lightPrimary = luminance(primary) > 0.55;
    const outline = lightPrimary ? 'rgba(8,10,13,.58)' : 'rgba(255,255,255,.26)';
    const monoFontSize = initials.length >= 4 ? 14 : initials.length === 3 ? 17 : 21;
    const plateWidth = initials.length >= 4 ? 54 : initials.length === 3 ? 49 : 42;

    return `<svg viewBox="0 0 100 112" role="presentation" focusable="false">
      <defs>
        <clipPath id="${id}-clip"><path d="${shieldPath}"/></clipPath>
        <linearGradient id="${id}-shine" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#FFFFFF" stop-opacity=".2"/>
          <stop offset=".48" stop-color="#FFFFFF" stop-opacity="0"/>
          <stop offset="1" stop-color="#000000" stop-opacity=".16"/>
        </linearGradient>
      </defs>
      <g clip-path="url(#${id}-clip)">
        ${crestPattern(primary, secondary, pattern)}
        <rect x="0" y="0" width="100" height="112" fill="url(#${id}-shine)"/>
        <path d="M-12 104 L100 32" stroke="#FFFFFF" stroke-opacity=".12" stroke-width="12"/>
        <rect x="24" y="43" width="${plateWidth}" height="28" rx="8" fill="rgba(8,10,13,.78)" stroke="rgba(255,255,255,.24)" stroke-width="1"/>
        <text x="50" y="63.5" text-anchor="middle" font-family="Barlow Condensed, Arial Narrow, sans-serif" font-size="${monoFontSize}" font-weight="800" letter-spacing=".3" fill="#F7FAFC">${esc(initials)}</text>
      </g>
      <path d="${shieldPath}" fill="none" stroke="${outline}" stroke-width="2.5"/>
      <path d="${innerPath}" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="1"/>
    </svg>`;
  }

  function crest(team, size = 44, loading = 'lazy') {
    const logo = team && typeof team.logoUrl === 'string' && /^https?:\/\//i.test(team.logoUrl)
      ? `<img class="crest-photo" src="${escAttr(team.logoUrl)}" alt="" loading="${loading}" decoding="async" referrerpolicy="no-referrer" onload="this.classList.add('is-loaded')" onerror="this.remove()">`
      : '';
    return `<span class="crest-wrap" style="--crest-size:${Number(size) || 44}px" aria-hidden="true"><span class="crest-shield">${shieldSVG(team || EMPTY_TEAM)}</span>${logo}</span>`;
  }

  function starRatingMarkup(stars) {
    const value = Number(stars) || 0;
    return `<span class="team-rating">${starIcon()}<span>${value.toFixed(1)}</span></span>`;
  }

  /* ───────────────────────────── State ─────────────────────────────────── */
  function defaultState() {
    return {
      matches: [],
      playerNames: { p1: 'Me', p2: 'Brother' },
      usedTeamIds: [],
      filters: {
        minStars: 3.5,
        maxStars: 5,
        league: 'All',
        noRepeats: true
      }
    };
  }

  function sanitizeNames(raw) {
    const p1 = cleanString(raw?.p1, 18) || 'Me';
    let p2 = cleanString(raw?.p2, 18) || 'Brother';
    if (p1.toLowerCase() === p2.toLowerCase()) {
      p2 = p1.toLowerCase() === 'brother' ? 'Me' : 'Brother';
    }
    return { p1, p2 };
  }

  function sanitizeFilters(raw) {
    const defaults = defaultState().filters;
    let min = Number(raw?.minStars);
    let max = Number(raw?.maxStars);
    if (!Number.isFinite(min)) min = defaults.minStars;
    if (!Number.isFinite(max)) max = defaults.maxStars;
    min = clamp(roundHalf(min), 3.5, 5);
    max = clamp(roundHalf(max), 3.5, 5);
    if (min > max) {
      [min, max] = [max, min];
    }
    const league = LEAGUE_FILTERS.has(raw?.league) ? raw.league : defaults.league;
    return {
      minStars: min,
      maxStars: max,
      league,
      noRepeats: raw?.noRepeats !== false
    };
  }

  function sanitizeTags(rawTags) {
    if (!Array.isArray(rawTags)) return [];
    const seen = new Set();
    const tags = [];
    for (const raw of rawTags) {
      if (typeof raw !== 'string') continue;
      const tag = cleanString(raw, 30);
      const key = tag.toLowerCase();
      if (!tag || seen.has(key)) continue;
      seen.add(key);
      tags.push(tag);
      if (tags.length >= 10) break;
    }
    return tags;
  }

  function normalizeTeamSnapshot(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (typeof raw.id === 'string' && TEAM_MAP[raw.id]) {
      return snapshotTeam(TEAM_MAP[raw.id]);
    }
    const name = cleanString(raw.name, 60);
    if (!name) return null;
    let stars = Number(raw.stars);
    if (!Number.isFinite(stars)) stars = 4;
    stars = clamp(roundHalf(stars), 3.5, 5);
    const logoUrl = typeof raw.logoUrl === 'string' && /^https?:\/\//i.test(raw.logoUrl) && raw.logoUrl.length < 500
      ? raw.logoUrl
      : undefined;
    return {
      id: cleanString(raw.id, 60) || slugify(name),
      name,
      league: cleanString(raw.league, 40) || 'Custom',
      country: cleanString(raw.country, 40),
      stars,
      primaryColor: safeColor(raw.primaryColor, '#B8FF00'),
      secondaryColor: safeColor(raw.secondaryColor, '#FFFFFF'),
      pattern: PATTERNS.has(raw.pattern) ? raw.pattern : 'solid',
      initials: (cleanString(raw.initials, 4) || initialsFromName(name)).toUpperCase(),
      logoUrl
    };
  }

  function toScore(value) {
    const score = Number(value);
    if (!Number.isInteger(score) || score < 0 || score > 99) return null;
    return score;
  }

  function normalizeMatch(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const p1Team = normalizeTeamSnapshot(raw.p1Team);
    const p2Team = normalizeTeamSnapshot(raw.p2Team);
    if (!p1Team || !p2Team) return null;
    if (p1Team.id === p2Team.id || normalizeText(p1Team.name) === normalizeText(p2Team.name)) return null;
    const p1Score = toScore(raw.p1Score);
    const p2Score = toScore(raw.p2Score);
    if (p1Score === null || p2Score === null) return null;
    const playedAt = normalizeDate(raw.playedAt ?? raw.date) || new Date().toISOString();
    const createdAt = normalizeDate(raw.createdAt) || playedAt;
    let pens = PEN_VALUES.has(raw.pens) ? raw.pens : null;
    if (p1Score !== p2Score) pens = null;
    return {
      id: cleanString(raw.id, 80) || uid(),
      source: raw.source === 'manual' ? 'manual' : 'draw',
      playedAt,
      createdAt,
      p1Name: cleanString(raw.p1Name, 18) || 'Me',
      p2Name: cleanString(raw.p2Name, 18) || 'Brother',
      p1Team,
      p2Team,
      p1Score,
      p2Score,
      pens,
      tags: sanitizeTags(raw.tags),
      note: cleanNote(raw.note, 280)
    };
  }

  function normalizeMatches(rawMatches) {
    if (!Array.isArray(rawMatches)) return [];
    const ids = new Set();
    const matches = [];
    for (const raw of rawMatches.slice(0, 5000)) {
      const match = normalizeMatch(raw);
      if (!match) continue;
      if (ids.has(match.id)) match.id = uid();
      ids.add(match.id);
      matches.push(match);
    }
    return matches;
  }

  function sanitizeState(raw) {
    if (!raw || typeof raw !== 'object') return defaultState();
    const usedTeamIds = Array.isArray(raw.usedTeamIds)
      ? [...new Set(raw.usedTeamIds.filter((id) => typeof id === 'string' && TEAM_MAP[id]))]
      : [];
    return {
      matches: normalizeMatches(raw.matches),
      playerNames: sanitizeNames(raw.playerNames),
      usedTeamIds,
      filters: sanitizeFilters(raw.filters)
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return sanitizeState(JSON.parse(raw));
    } catch (error) {
      storageLoadError = true;
      console.warn('FC Pitch Night could not read local storage.', error);
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (error) {
      console.warn('FC Pitch Night could not write local storage.', error);
      if (!warnedStorageWrite) {
        warnedStorageWrite = true;
        showToast('Browser storage is unavailable. Your data may not survive a refresh.', 'error');
      }
      return false;
    }
  }

  let saveTimer = null;
  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      saveState();
    }, 180);
  }

  /* ───────────────────────────── Results & stats ───────────────────────── */
  function matchOutcome(match) {
    if (match.p1Score > match.p2Score) return 'p1';
    if (match.p2Score > match.p1Score) return 'p2';
    if (match.pens === 'p1' || match.pens === 'p2') return match.pens;
    return 'draw';
  }

  function sideResult(match, side) {
    const outcome = matchOutcome(match);
    if (outcome === side) return 'win';
    if (outcome === 'draw') return 'draw';
    return 'loss';
  }

  function sortMatches(matches) {
    return [...matches].sort((a, b) => {
      const playedA = new Date(a.playedAt).getTime() || 0;
      const playedB = new Date(b.playedAt).getTime() || 0;
      if (playedA !== playedB) return playedB - playedA;
      const createdA = new Date(a.createdAt).getTime() || 0;
      const createdB = new Date(b.createdAt).getTime() || 0;
      return createdB - createdA;
    });
  }

  function computeSummary(matches) {
    const summary = {
      total: matches.length,
      p1Wins: 0,
      p2Wins: 0,
      draws: 0,
      p1GF: 0,
      p1GA: 0,
      p2GF: 0,
      p2GA: 0
    };
    for (const match of matches) {
      const outcome = matchOutcome(match);
      if (outcome === 'p1') summary.p1Wins += 1;
      else if (outcome === 'p2') summary.p2Wins += 1;
      else summary.draws += 1;
      summary.p1GF += match.p1Score;
      summary.p1GA += match.p2Score;
      summary.p2GF += match.p2Score;
      summary.p2GA += match.p1Score;
    }
    summary.p1GD = summary.p1GF - summary.p1GA;
    summary.p2GD = summary.p2GF - summary.p2GA;
    summary.p1WinPct = summary.total ? Math.round((summary.p1Wins / summary.total) * 100) : 0;
    summary.p2WinPct = summary.total ? Math.round((summary.p2Wins / summary.total) * 100) : 0;
    summary.drawPct = summary.total ? Math.round((summary.draws / summary.total) * 100) : 0;
    return summary;
  }

  function currentStreak(sortedNewestFirst) {
    if (!sortedNewestFirst.length) return null;
    const outcome = matchOutcome(sortedNewestFirst[0]);
    let count = 0;
    for (const match of sortedNewestFirst) {
      if (matchOutcome(match) !== outcome) break;
      count += 1;
    }
    return { outcome, count };
  }

  function lastFive(sortedNewestFirst, side) {
    return sortedNewestFirst.slice(0, 5).map((match) => ({
      result: sideResult(match, side),
      match
    }));
  }

  function signed(value) {
    return value > 0 ? `+${value}` : String(value);
  }

  function resultLabel(result) {
    if (result === 'win') return 'W';
    if (result === 'loss') return 'L';
    return 'D';
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return '—';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function hexToRgba(hex, alpha) {
    const value = safeColor(hex, '#B8FF00').slice(1);
    const red = parseInt(value.slice(0, 2), 16);
    const green = parseInt(value.slice(2, 4), 16);
    const blue = parseInt(value.slice(4, 6), 16);
    return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
  }

  function teamSub(team) {
    if (!team) return '';
    const league = team.league === 'National Teams' ? 'International' : team.league;
    return [league, team.country].filter(Boolean).join(' · ');
  }

  function leagueRank(league) {
    if (league === 'Premier League') return 0;
    if (league === 'La Liga') return 1;
    if (league === 'Serie A') return 2;
    if (league === 'Bundesliga') return 3;
    if (league === 'Ligue 1') return 4;
    if (league === 'National Teams') return 6;
    return 5;
  }

  /* ───────────────────────────── Toasts ────────────────────────────────── */
  function showToast(message, type = 'success', duration = 3200) {
    const region = $('#toast-region');
    if (!region) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const iconName = type === 'error' || type === 'info' ? 'info' : 'check';
    toast.innerHTML = `${icon(iconName)}<span>${esc(message)}</span>`;
    region.appendChild(toast);
    while (region.children.length > 3) {
      region.firstElementChild.remove();
    }
    setTimeout(() => {
      toast.classList.add('is-leaving');
      setTimeout(() => toast.remove(), 230);
    }, duration);
  }

  /* ───────────────────────────── Dialogs ───────────────────────────────── */
  function openDialog(dialog) {
    if (!dialog || dialog.open) return false;
    try {
      dialog.showModal();
      document.documentElement.classList.add('modal-open');
      return true;
    } catch (error) {
      console.warn('FC Pitch Night could not open a dialog.', error);
      return false;
    }
  }

  function closeDialog(dialog) {
    if (dialog && dialog.open) dialog.close();
  }

  function askConfirm({ title, message, confirmLabel = 'Delete', iconName = 'trash', danger = true }) {
    const dialog = $('#confirm-dialog');
    if (!dialog) return Promise.resolve(false);
    if (dialog.open) return Promise.resolve(false);
    $('#confirm-title').textContent = title;
    $('#confirm-message').textContent = message;
    const okButton = $('#confirm-ok');
    okButton.textContent = confirmLabel;
    okButton.className = danger ? 'btn btn-danger-solid' : 'btn btn-primary';
    const iconUse = $('#confirm-icon use');
    if (iconUse) iconUse.setAttribute('href', `#i-${iconName}`);
    dialog.returnValue = '';
    return new Promise((resolve) => {
      dialog.addEventListener('close', () => {
        resolve(dialog.returnValue === 'confirm');
      }, { once: true });
      if (!openDialog(dialog)) resolve(false);
    });
  }

  function setupDialogBackdrops() {
    $$('dialog.modal').forEach((dialog) => {
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) dialog.close();
      });
    });
    document.addEventListener('close', (event) => {
      const isDialog = typeof HTMLDialogElement !== 'undefined' && event.target instanceof HTMLDialogElement;
      if (isDialog || (event.target && event.target.tagName === 'DIALOG')) {
        if (!document.querySelector('dialog[open]')) {
          document.documentElement.classList.remove('modal-open');
        }
      }
    }, true);
  }

  /* ───────────────────────────── Network & install ─────────────────────── */
  function updateNetwork() {
    const online = navigator.onLine;
    const pill = $('#net-pill');
    const label = $('#net-label');
    if (pill) pill.classList.toggle('offline', !online);
    if (label) label.textContent = online ? 'Online' : 'Offline';
    if (pill) {
      pill.title = online
        ? 'Online — live crests can load.'
        : 'Offline — the app and your saved data still work.';
    }
  }

  function setupNetwork() {
    updateNetwork();
    window.addEventListener('online', updateNetwork);
    window.addEventListener('offline', updateNetwork);
  }

  function isStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }

  function updateInstallUI() {
    const installed = isStandalone();
    const button = $('#install-btn');
    const label = $('#install-state-label');
    const row = $('#install-state-dot')?.closest('.status-row');
    const help = $('#install-help');
    if (button) button.hidden = installed || !installPrompt;
    if (row) row.classList.toggle('is-ready', installed || Boolean(installPrompt));
    if (label) {
      label.textContent = installed
        ? 'Installed on this device'
        : installPrompt
          ? 'Ready to install'
          : 'Not installed yet';
    }
    if (help) {
      if (installed) {
        help.textContent = 'You are running the installed app. Launch it from your home screen for the full match-night feel.';
      } else if (installPrompt) {
        help.textContent = 'Tap Install FC Pitch Night, then confirm in the browser prompt. The app opens full-screen with no address bar.';
      } else {
        help.innerHTML = 'On Android Chrome: tap the ⋮ menu, then <strong>Add to Home screen</strong> or <strong>Install app</strong>. On iPhone Safari: Share → Add to Home Screen.';
      }
    }
  }

  function setupInstall() {
    window.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      installPrompt = event;
      updateInstallUI();
    });
    window.addEventListener('appinstalled', () => {
      installPrompt = null;
      updateInstallUI();
      showToast('Installed. See you on the home screen.', 'success');
    });
    const button = $('#install-btn');
    if (button) {
      button.addEventListener('click', async () => {
        if (!installPrompt) {
          showToast('Use your browser menu → Add to Home screen.', 'info');
          return;
        }
        const prompt = installPrompt;
        installPrompt = null;
        try {
          prompt.prompt();
          const choice = await prompt.userChoice;
          if (choice.outcome === 'accepted') {
            showToast('Installing FC Pitch Night…', 'success');
          } else {
            showToast('Install cancelled. You can add it from the browser menu later.', 'info');
          }
        } catch (error) {
          console.warn('FC Pitch Night install prompt failed.', error);
          showToast('The install prompt could not open. Use your browser menu instead.', 'error');
        }
        updateInstallUI();
      });
    }
    updateInstallUI();
  }

  async function setupServiceWorker() {
    const label = $('#offline-ready-label');
    const row = $('#offline-ready-dot')?.closest('.status-row');
    if (!('serviceWorker' in navigator)) {
      if (label) label.textContent = 'Offline cache unsupported';
      return;
    }
    if (!/^https?:$/.test(window.location.protocol)) {
      if (label) label.textContent = 'Offline mode needs a web server';
      return;
    }
    try {
      await navigator.serviceWorker.register('./sw.js');
      await navigator.serviceWorker.ready;
      if (row) row.classList.add('is-ready');
      if (label) label.textContent = 'Offline ready';
    } catch (error) {
      console.warn('FC Pitch Night service worker registration failed.', error);
      if (label) label.textContent = 'Offline cache unavailable';
    }
  }

  /* ───────────────────────────── Tabs ──────────────────────────────────── */
  const TABS = ['draw', 'log', 'stats', 'settings'];

  function currentTabFromHash() {
    const hash = window.location.hash.replace(/^#/, '');
    return TABS.includes(hash) ? hash : 'draw';
  }

  function activateTab(tab, { scroll = true } = {}) {
    const next = TABS.includes(tab) ? tab : 'draw';
    ui.activeTab = next;
    $$('.view').forEach((view) => {
      view.hidden = view.dataset.view !== next;
    });
    $$('.nav-item').forEach((item) => {
      if (item.dataset.tab === next) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });
    if (next === 'draw') {
      renderPlayerCards();
      renderDrawRecorder({ syncFields: false });
      updatePoolUI();
    } else if (next === 'log') {
      renderManualAll();
    } else if (next === 'stats') {
      renderStats();
    } else if (next === 'settings') {
      renderSettings();
    }
    if (scroll) window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function setupTabs() {
    window.addEventListener('hashchange', () => {
      activateTab(currentTabFromHash());
    });
    $$('.nav-item').forEach((item) => {
      item.addEventListener('click', () => {
        if (item.dataset.tab === ui.activeTab) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    });
  }

  /* ───────────────────────────── Draw pool ─────────────────────────────── */
  function teamMatchesFilters(team) {
    const filters = state.filters;
    if (filters.league === 'Top 5 Leagues') {
      if (!TOP5_LEAGUES.includes(team.league)) return false;
    } else if (filters.league !== 'All' && team.league !== filters.league) {
      return false;
    }
    return team.stars >= filters.minStars && team.stars <= filters.maxStars;
  }

  function getPool({ respectUsed = true, excludeIds = [] } = {}) {
    return ALL_TEAMS.filter((team) => {
      if (!teamMatchesFilters(team)) return false;
      if (respectUsed && state.filters.noRepeats && state.usedTeamIds.includes(team.id)) return false;
      if (excludeIds.includes(team.id)) return false;
      return true;
    });
  }

  function usedInFilteredPool() {
    return state.usedTeamIds.filter((id) => {
      const team = getTeam(id);
      return team && teamMatchesFilters(team);
    }).length;
  }

  function updateRangeFills() {
    const minInput = $('#min-stars');
    const maxInput = $('#max-stars');
    if (!minInput || !maxInput) return;
    const span = 1.5;
    const minPct = ((Number(minInput.value) - 3.5) / span) * 100;
    const maxPct = ((Number(maxInput.value) - 3.5) / span) * 100;
    minInput.style.setProperty('--fill', `${minPct}%`);
    maxInput.style.setProperty('--fill', `${maxPct}%`);
    const minOut = $('#min-stars-out');
    const maxOut = $('#max-stars-out');
    const summary = $('#rating-summary');
    if (minOut) minOut.textContent = `${Number(minInput.value).toFixed(1)}★`;
    if (maxOut) maxOut.textContent = `${Number(maxInput.value).toFixed(1)}★`;
    if (summary) summary.textContent = `${Number(minInput.value).toFixed(1)}★ – ${Number(maxInput.value).toFixed(1)}★`;
  }

  function applyFiltersToUI() {
    const filters = state.filters;
    const minInput = $('#min-stars');
    const maxInput = $('#max-stars');
    const league = $('#league-filter');
    const noRepeats = $('#no-repeats');
    if (minInput) minInput.value = String(filters.minStars);
    if (maxInput) maxInput.value = String(filters.maxStars);
    if (league) league.value = filters.league;
    if (noRepeats) noRepeats.checked = filters.noRepeats;
    updateRangeFills();
    const filtersBody = $('#filters-body');
    const toggle = $('#filters-toggle');
    if (filtersBody) filtersBody.hidden = !ui.filtersOpen;
    if (toggle) {
      toggle.setAttribute('aria-expanded', String(ui.filtersOpen));
      toggle.setAttribute('aria-label', ui.filtersOpen ? 'Collapse draw filters' : 'Expand draw filters');
    }
  }

  function updatePoolUI() {
    const filtered = ALL_TEAMS.filter(teamMatchesFilters);
    const available = getPool().length;
    const used = usedInFilteredPool();
    const poolCount = $('#pool-count');
    const headCount = $('#head-pool-count');
    const poolLabel = $('#pool-count-label');
    const message = $('#pool-message');
    if (poolCount) poolCount.textContent = String(available);
    if (headCount) headCount.textContent = String(available);
    if (poolLabel) poolLabel.textContent = state.filters.noRepeats ? 'teams left · no repeats' : 'teams available';
    if (message) {
      message.className = 'pool-message';
      if (!ALL_TEAMS.length) {
        message.textContent = 'The team database did not load. Reload the app to try again.';
        message.classList.add('is-error');
      } else if (!filtered.length) {
        message.textContent = 'No teams match these filters. Widen the star range or pick another league.';
        message.classList.add('is-error');
      } else if (!available) {
        message.textContent = `All ${filtered.length} matching teams have been drawn. Reset drawn teams or turn off No repeats.`;
        message.classList.add('is-warning');
      } else if (available === 1) {
        message.textContent = 'Only one team left in this pool. Reset drawn teams to keep both sides fresh.';
        message.classList.add('is-warning');
      } else if (state.filters.noRepeats && available <= 3) {
        message.textContent = `Only ${available} teams left before the pool runs dry.${used ? ` ${used} drawn this session.` : ''}`;
        message.classList.add('is-warning');
      } else {
        const usedCopy = state.filters.noRepeats && used ? ` · ${used} drawn this session` : '';
        message.textContent = `${plural(filtered.length, 'team')} match your filters${usedCopy}.`;
      }
    }
    const spinButton = $('#spin-btn');
    if (spinButton) spinButton.disabled = isSpinning || available < 2;
    updateSaveButtons();
  }

  /* ───────────────────────────── Player cards ───────────────────────────── */
  function renderPlayerCard(side, team = getTeam(side === 'p1' ? draw.p1TeamId : draw.p2TeamId), { spinning = false } = {}) {
    const card = $(`#player-card-${side}`);
    if (!card) return;
    const playerName = state.playerNames[side];
    const vetoUsed = side === 'p1' ? draw.vetoP1 : draw.vetoP2;
    const hasTeam = Boolean(team);
    card.classList.toggle('is-empty', !hasTeam);
    card.classList.toggle('is-spinning', spinning);
    if (hasTeam) {
      card.style.setProperty('--team-glow', hexToRgba(team.primaryColor, 0.2));
    } else {
      card.style.removeProperty('--team-glow');
    }
    card.innerHTML = `
      <span class="player-tag">${esc(playerName)}</span>
      ${crest(team || EMPTY_TEAM, 74)}
      <h2 class="team-name">${esc(hasTeam ? team.name : 'No team yet')}</h2>
      <span class="team-league">${esc(hasTeam ? teamSub(team) : 'Awaiting draw')}</span>
      ${hasTeam ? starRatingMarkup(team.stars) : ''}
      <button type="button" class="veto-btn" data-veto="${side}" ${!hasTeam || vetoUsed || isSpinning || spinning ? 'disabled' : ''} title="One veto per player per match">
        ${icon(vetoUsed ? 'check' : 'shield')}
        <span>${vetoUsed ? 'Veto used' : 'Veto team'}</span>
      </button>`;
  }

  function renderPlayerCards() {
    renderPlayerCard('p1');
    renderPlayerCard('p2');
  }

  function resetDrawState({ keepTeams = false } = {}) {
    if (!keepTeams) {
      draw.p1TeamId = null;
      draw.p2TeamId = null;
    }
    draw.vetoP1 = false;
    draw.vetoP2 = false;
    draw.p1Score = 0;
    draw.p2Score = 0;
    draw.pens = null;
    draw.tags = [];
    draw.note = '';
    draw.justSaved = false;
  }

  function spinMatchup() {
    if (isSpinning) return;
    const pool = getPool();
    if (pool.length < 2) {
      updatePoolUI();
      showToast('Not enough teams in the pool. Widen your filters or reset drawn teams.', 'error');
      return;
    }
    isSpinning = true;
    draw.justSaved = false;
    const spinButton = $('#spin-btn');
    const swapButton = $('#swap-btn');
    const spinLabel = spinButton ? $('.spin-label', spinButton) : null;
    if (spinButton) {
      spinButton.classList.add('is-spinning');
      spinButton.disabled = true;
      spinButton.setAttribute('aria-busy', 'true');
    }
    if (spinLabel) spinLabel.textContent = 'Drawing…';
    if (swapButton) swapButton.disabled = true;
    updateSaveButtons();
    updateDrawSyncBadge();

    const finish = () => {
      if (spinTimer) {
        clearInterval(spinTimer);
        spinTimer = null;
      }
      const [team1, team2] = shuffled(pool).slice(0, 2);
      draw.p1TeamId = team1.id;
      draw.p2TeamId = team2.id;
      if (state.filters.noRepeats) {
        const used = new Set(state.usedTeamIds);
        used.add(team1.id);
        used.add(team2.id);
        state.usedTeamIds = [...used];
      }
      resetDrawState({ keepTeams: true });
      isSpinning = false;
      if (spinButton) {
        spinButton.classList.remove('is-spinning');
        spinButton.disabled = false;
        spinButton.removeAttribute('aria-busy');
      }
      if (spinLabel) spinLabel.textContent = 'Spin Matchup';
      if (swapButton) swapButton.disabled = false;
      renderPlayerCards();
      ['p1', 'p2'].forEach((side) => {
        const card = $(`#player-card-${side}`);
        if (!card) return;
        card.classList.add('just-landed');
        setTimeout(() => card.classList.remove('just-landed'), 450);
      });
      renderDrawRecorder({ syncFields: true });
      updatePoolUI();
      updateSaveButtons();
      saveState();
      showToast(`${team1.name} vs ${team2.name}. Sort it out on the pitch.`, 'success');
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      finish();
      return;
    }

    spinTimer = setInterval(() => {
      const tick = shuffled(pool);
      renderPlayerCard('p1', tick[0], { spinning: true });
      renderPlayerCard('p2', tick[1], { spinning: true });
    }, 85);
    setTimeout(finish, 1250);
  }

  function vetoTeam(side) {
    if (isSpinning) return;
    const currentId = side === 'p1' ? draw.p1TeamId : draw.p2TeamId;
    const otherId = side === 'p1' ? draw.p2TeamId : draw.p1TeamId;
    const alreadyUsed = side === 'p1' ? draw.vetoP1 : draw.vetoP2;
    if (!currentId || !otherId || alreadyUsed) return;
    const pool = getPool({ excludeIds: [currentId, otherId] });
    if (!pool.length) {
      showToast('No other team fits these filters. Change the pool or reset drawn teams.', 'error');
      return;
    }
    const nextTeam = pick(pool);
    if (side === 'p1') {
      draw.p1TeamId = nextTeam.id;
      draw.vetoP1 = true;
    } else {
      draw.p2TeamId = nextTeam.id;
      draw.vetoP2 = true;
    }
    if (state.filters.noRepeats) {
      const used = new Set(state.usedTeamIds);
      used.add(currentId);
      used.add(nextTeam.id);
      state.usedTeamIds = [...used];
    }
    draw.p1Score = 0;
    draw.p2Score = 0;
    draw.pens = null;
    draw.justSaved = false;
    renderPlayerCards();
    const card = $(`#player-card-${side}`);
    if (card) {
      card.classList.add('just-landed');
      setTimeout(() => card.classList.remove('just-landed'), 450);
    }
    renderDrawRecorder({ syncFields: false });
    updatePoolUI();
    saveState();
    showToast(`Veto used — ${nextTeam.name} steps in.`, 'info');
  }

  function swapSides() {
    if (isSpinning) return;
    if (!draw.p1TeamId && !draw.p2TeamId) {
      showToast('Spin a matchup first.', 'info');
      return;
    }
    [draw.p1TeamId, draw.p2TeamId] = [draw.p2TeamId, draw.p1TeamId];
    [draw.p1Score, draw.p2Score] = [draw.p2Score, draw.p1Score];
    [draw.vetoP1, draw.vetoP2] = [draw.vetoP2, draw.vetoP1];
    if (draw.pens === 'p1') draw.pens = 'p2';
    else if (draw.pens === 'p2') draw.pens = 'p1';
    draw.justSaved = false;
    renderPlayerCards();
    renderDrawRecorder({ syncFields: false });
    showToast('Sides swapped.', 'info');
  }

  /* ───────────────────────────── Scoreboard ────────────────────────────── */
  function scoreboardMarkup({ context, p1Name, p2Name, p1Team, p2Team, p1Score, p2Score }) {
    const ready = Boolean(p1Team && p2Team);
    const sideMarkup = (side, name, team, score) => {
      const canStepDown = ready && Boolean(team) && score > 0;
      const canStepUp = ready && Boolean(team) && score < 99;
      return `<div class="score-side ${side}">
        <div class="score-who">${esc(name)}</div>
        <div class="score-team">
          ${team ? crest(team, 24) : ''}
          <span class="score-team-name">${esc(team ? team.name : 'Choose team')}</span>
        </div>
        <div class="score-controls">
          <button type="button" class="score-step" data-score-step data-context="${context}" data-side="${side}" data-delta="-1" aria-label="Decrease ${escAttr(name)} score" ${canStepDown ? '' : 'disabled'}>${icon('minus')}</button>
          <span class="score-number" data-score-number="${side}">${score}</span>
          <button type="button" class="score-step" data-score-step data-context="${context}" data-side="${side}" data-delta="1" aria-label="Increase ${escAttr(name)} score" ${canStepUp ? '' : 'disabled'}>${icon('plus')}</button>
        </div>
      </div>`;
    };
    return `<div class="score-grid">
      ${sideMarkup('p1', p1Name, p1Team, p1Score)}
      <div class="score-colon" aria-hidden="true">:</div>
      ${sideMarkup('p2', p2Name, p2Team, p2Score)}
    </div>`;
  }

  function getMatchDraft(context) {
    if (context === 'draw') {
      return {
        p1Name: state.playerNames.p1,
        p2Name: state.playerNames.p2,
        p1Team: getTeam(draw.p1TeamId),
        p2Team: getTeam(draw.p2TeamId),
        p1Score: draw.p1Score,
        p2Score: draw.p2Score,
        pens: draw.pens
      };
    }
    if (context === 'manual') {
      return {
        p1Name: state.playerNames.p1,
        p2Name: state.playerNames.p2,
        p1Team: getTeam(manual.p1TeamId),
        p2Team: getTeam(manual.p2TeamId),
        p1Score: manual.p1Score,
        p2Score: manual.p2Score,
        pens: manual.pens
      };
    }
    if (context === 'edit' && editState) {
      return {
        p1Name: editState.match.p1Name,
        p2Name: editState.match.p2Name,
        p1Team: editState.match.p1Team,
        p2Team: editState.match.p2Team,
        p1Score: editState.p1Score,
        p2Score: editState.p2Score,
        pens: editState.pens
      };
    }
    return null;
  }

  function scoreboardElement(context) {
    if (context === 'draw') return $('#draw-scoreboard');
    if (context === 'manual') return $('#manual-scoreboard');
    if (context === 'edit') return $('#edit-scoreboard');
    return null;
  }

  function penaltyElement(context) {
    if (context === 'draw') return $('#draw-penalty-panel');
    if (context === 'manual') return $('#manual-penalty-panel');
    if (context === 'edit') return $('#edit-penalty-panel');
    return null;
  }

  function refreshScoreUI(context) {
    const draft = getMatchDraft(context);
    const root = scoreboardElement(context);
    if (!draft || !root) return;
    root.querySelectorAll('[data-score-number]').forEach((element) => {
      element.textContent = String(draft[`${element.dataset.scoreNumber}Score`]);
    });
    const ready = Boolean(draft.p1Team && draft.p2Team);
    root.querySelectorAll('[data-score-step]').forEach((button) => {
      const side = button.dataset.side;
      const delta = Number(button.dataset.delta);
      const score = side === 'p1' ? draft.p1Score : draft.p2Score;
      const hasTeam = Boolean(side === 'p1' ? draft.p1Team : draft.p2Team);
      button.disabled = !ready || !hasTeam || (delta < 0 ? score <= 0 : score >= 99);
    });
    renderPenaltyPanel(context);
    if (context === 'draw') updateDrawSyncBadge();
    updateSaveButtons();
  }

  function adjustScore(context, side, delta) {
    if (side !== 'p1' && side !== 'p2') return;
    const key = side === 'p1' ? 'p1Score' : 'p2Score';
    if (context === 'draw') {
      if (!draw.p1TeamId || !draw.p2TeamId) return;
      const next = clamp(draw[key] + delta, 0, 99);
      if (next === draw[key]) return;
      draw[key] = next;
      if (draw.p1Score !== draw.p2Score) draw.pens = null;
      draw.justSaved = false;
    } else if (context === 'manual') {
      if (!manual.p1TeamId || !manual.p2TeamId) return;
      const next = clamp(manual[key] + delta, 0, 99);
      if (next === manual[key]) return;
      manual[key] = next;
      if (manual.p1Score !== manual.p2Score) manual.pens = null;
    } else if (context === 'edit' && editState) {
      const next = clamp(editState[key] + delta, 0, 99);
      if (next === editState[key]) return;
      editState[key] = next;
      if (editState.p1Score !== editState.p2Score) editState.pens = null;
    } else {
      return;
    }
    refreshScoreUI(context);
  }

  function penaltyPanelMarkup(context, draft) {
    const isSelected = (value) => {
      if (value === 'none') return draft.pens !== 'p1' && draft.pens !== 'p2';
      return draft.pens === value;
    };
    return `<div class="penalty-head">${icon('trophy')} Penalty shootout</div>
      <p class="penalty-copy">Scores are level. If it went to penalties, pick the winner — otherwise save it as a draw.</p>
      <div class="pen-options">
        <button type="button" class="pen-btn" data-pen-context="${context}" data-pen-value="p1" aria-pressed="${isSelected('p1')}">${esc(draft.p1Name)} on pens</button>
        <button type="button" class="pen-btn" data-pen-context="${context}" data-pen-value="none" aria-pressed="${isSelected('none')}">No pens</button>
        <button type="button" class="pen-btn" data-pen-context="${context}" data-pen-value="p2" aria-pressed="${isSelected('p2')}">${esc(draft.p2Name)} on pens</button>
      </div>`;
  }

  function renderPenaltyPanel(context) {
    const panel = penaltyElement(context);
    if (!panel) return;
    const draft = getMatchDraft(context);
    if (!draft || !draft.p1Team || !draft.p2Team || draft.p1Score !== draft.p2Score) {
      panel.hidden = true;
      panel.innerHTML = '';
      if (draft && draft.pens) {
        if (context === 'draw') draw.pens = null;
        else if (context === 'manual') manual.pens = null;
        else if (context === 'edit' && editState) editState.pens = null;
      }
      return;
    }
    panel.hidden = false;
    panel.innerHTML = penaltyPanelMarkup(context, draft);
  }

  function setPenalty(context, value) {
    const draft = getMatchDraft(context);
    if (!draft || !draft.p1Team || !draft.p2Team || draft.p1Score !== draft.p2Score) return;
    const next = value === 'p1' || value === 'p2' ? value : null;
    if (context === 'draw') {
      draw.pens = next;
      draw.justSaved = false;
      updateDrawSyncBadge();
    } else if (context === 'manual') {
      manual.pens = next;
    } else if (context === 'edit' && editState) {
      editState.pens = next;
    } else {
      return;
    }
    const panel = penaltyElement(context);
    if (panel) {
      panel.querySelectorAll('[data-pen-value]').forEach((button) => {
        const buttonValue = button.dataset.penValue === 'none' ? null : button.dataset.penValue;
        button.setAttribute('aria-pressed', String(buttonValue === next));
      });
    }
  }

  function tagsMarkup(context, selected) {
    return TAG_OPTIONS.map((tag) => `<button type="button" class="chip" data-tag-context="${context}" data-tag-value="${escAttr(tag)}" aria-pressed="${selected.includes(tag)}">${esc(tag)}</button>`).join('');
  }

  function tagsElement(context) {
    if (context === 'draw') return $('#draw-tags');
    if (context === 'manual') return $('#manual-tags');
    if (context === 'edit') return $('#edit-tags');
    return null;
  }

  function renderTags(context) {
    const element = tagsElement(context);
    if (!element) return;
    let selected = [];
    if (context === 'draw') selected = draw.tags;
    else if (context === 'manual') selected = manual.tags;
    else if (context === 'edit' && editState) selected = editState.tags;
    element.innerHTML = tagsMarkup(context, selected);
  }

  function toggleTag(context, tag) {
    if (!TAG_OPTIONS.includes(tag)) return;
    let list = null;
    if (context === 'draw') list = draw.tags;
    else if (context === 'manual') list = manual.tags;
    else if (context === 'edit' && editState) list = editState.tags;
    if (!list) return;
    const index = list.indexOf(tag);
    if (index >= 0) list.splice(index, 1);
    else if (list.length < 10) list.push(tag);
    $$(`[data-tag-context="${context}"]`).forEach((button) => {
      if (button.dataset.tagValue === tag) {
        button.setAttribute('aria-pressed', String(list.includes(tag)));
      }
    });
    if (context === 'draw') {
      draw.justSaved = false;
      updateDrawSyncBadge();
    }
  }

  /* ───────────────────────────── Draw recorder ─────────────────────────── */
  function updateDrawSyncBadge() {
    const badge = $('#recorder-sync');
    if (!badge) return;
    badge.classList.remove('synced');
    if (isSpinning) {
      badge.textContent = 'Drawing…';
      return;
    }
    if (!draw.p1TeamId || !draw.p2TeamId) {
      badge.textContent = 'Awaiting draw';
      return;
    }
    if (draw.justSaved) {
      badge.textContent = 'Saved · rematch ready';
      badge.classList.add('synced');
      return;
    }
    const touched = draw.p1Score > 0 || draw.p2Score > 0 || Boolean(draw.pens) || draw.tags.length > 0 || Boolean(draw.note.trim());
    badge.textContent = touched ? 'Recording' : 'Ready to record';
    if (touched) badge.classList.add('synced');
  }

  function updateSaveButtons() {
    const drawButton = $('#save-draw-btn');
    if (drawButton) drawButton.disabled = isSpinning || !draw.p1TeamId || !draw.p2TeamId;
    const manualButton = $('#save-manual-btn');
    if (manualButton) {
      manualButton.disabled = !manual.p1TeamId || !manual.p2TeamId || manual.p1TeamId === manual.p2TeamId;
    }
    const swapButton = $('#swap-btn');
    if (swapButton) swapButton.disabled = isSpinning || (!draw.p1TeamId && !draw.p2TeamId);
  }

  function renderDrawRecorder({ syncFields = false } = {}) {
    const empty = $('#recorder-empty');
    const body = $('#recorder-body');
    const p1Team = getTeam(draw.p1TeamId);
    const p2Team = getTeam(draw.p2TeamId);
    const hasMatchup = Boolean(p1Team && p2Team);
    if (empty) empty.hidden = hasMatchup;
    if (body) body.hidden = !hasMatchup;
    if (!hasMatchup) {
      updateDrawSyncBadge();
      updateSaveButtons();
      return;
    }
    const scoreboard = $('#draw-scoreboard');
    if (scoreboard) {
      scoreboard.innerHTML = scoreboardMarkup({
        context: 'draw',
        p1Name: state.playerNames.p1,
        p2Name: state.playerNames.p2,
        p1Team,
        p2Team,
        p1Score: draw.p1Score,
        p2Score: draw.p2Score
      });
    }
    renderPenaltyPanel('draw');
    if (syncFields) {
      renderTags('draw');
      const note = $('#draw-note');
      if (note) note.value = draw.note;
    }
    updateDrawSyncBadge();
    updateSaveButtons();
  }

  function saveDrawMatch() {
    if (isSpinning) return;
    const p1Team = getTeam(draw.p1TeamId);
    const p2Team = getTeam(draw.p2TeamId);
    if (!p1Team || !p2Team) {
      showToast('Spin a matchup before saving a result.', 'error');
      return;
    }
    if (p1Team.id === p2Team.id) {
      showToast('Both players cannot use the same team.', 'error');
      return;
    }
    const pens = draw.p1Score === draw.p2Score ? draw.pens : null;
    const match = normalizeMatch({
      id: uid(),
      source: 'draw',
      playedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      p1Name: state.playerNames.p1,
      p2Name: state.playerNames.p2,
      p1Team: snapshotTeam(p1Team),
      p2Team: snapshotTeam(p2Team),
      p1Score: draw.p1Score,
      p2Score: draw.p2Score,
      pens,
      tags: draw.tags,
      note: draw.note
    });
    if (!match) {
      showToast('That result could not be saved. Check the scores and try again.', 'error');
      return;
    }
    state.matches.unshift(match);
    saveState();
    const outcome = matchOutcome(match);
    let message;
    if (match.pens) {
      const winnerName = match.pens === 'p1' ? match.p1Name : match.p2Name;
      message = `${winnerName} wins the shootout after ${match.p1Score}–${match.p2Score}.`;
    } else if (outcome === 'p1') {
      message = `${match.p1Name} wins ${match.p1Score}–${match.p2Score}.`;
    } else if (outcome === 'p2') {
      message = `${match.p2Name} wins ${match.p1Score}–${match.p2Score}.`;
    } else {
      message = `Draw recorded — ${match.p1Score}–${match.p2Score}.`;
    }
    resetDrawState({ keepTeams: true });
    draw.justSaved = true;
    renderPlayerCards();
    renderDrawRecorder({ syncFields: true });
    updatePoolUI();
    updateSaveButtons();
    renderStats();
    renderDataSummary();
    updateFooter();
    showToast(message, 'success');
  }

  /* ───────────────────────────── Manual log ────────────────────────────── */
  function resetManualState({ keepDate = true } = {}) {
    manual.p1TeamId = null;
    manual.p2TeamId = null;
    manual.p1Score = 0;
    manual.p2Score = 0;
    manual.pens = null;
    manual.tags = [];
    manual.note = '';
    if (!keepDate) manual.date = todayInputValue();
  }

  function renderManualPicker(side) {
    const button = $(`#manual-pick-${side}`);
    if (!button) return;
    const team = getTeam(side === 'p1' ? manual.p1TeamId : manual.p2TeamId);
    const playerName = state.playerNames[side];
    if (!team) {
      button.innerHTML = `<span class="picker-placeholder">Choose ${esc(playerName)}'s team</span>`;
      button.setAttribute('aria-label', `Choose a team for ${playerName}`);
      return;
    }
    button.innerHTML = `${crest(team, 42)}
      <span class="team-picker-info">
        <span class="picker-label">${esc(playerName)}</span>
        <span class="team-picker-name">${esc(team.name)}</span>
        <span class="team-picker-sub">${esc(teamSub(team))} · ${team.stars.toFixed(1)}★</span>
      </span>
      <span class="team-picker-change">Change</span>`;
    button.setAttribute('aria-label', `Change ${playerName}'s team. Currently ${team.name}`);
  }

  function renderManualScoreboard() {
    const scoreboard = $('#manual-scoreboard');
    if (!scoreboard) return;
    scoreboard.innerHTML = scoreboardMarkup({
      context: 'manual',
      p1Name: state.playerNames.p1,
      p2Name: state.playerNames.p2,
      p1Team: getTeam(manual.p1TeamId),
      p2Team: getTeam(manual.p2TeamId),
      p1Score: manual.p1Score,
      p2Score: manual.p2Score
    });
    renderPenaltyPanel('manual');
    updateSaveButtons();
  }

  function renderManualAll() {
    renderManualPicker('p1');
    renderManualPicker('p2');
    const dateInput = $('#manual-date');
    if (dateInput) {
      if (!manualDateInitialised) {
        dateInput.value = manual.date;
        manualDateInitialised = true;
      } else if (!dateInput.value) {
        dateInput.value = manual.date;
      }
    }
    renderManualScoreboard();
    renderTags('manual');
    const note = $('#manual-note');
    if (note) note.value = manual.note;
    updateSaveButtons();
  }

  function saveManualMatch() {
    const p1Team = getTeam(manual.p1TeamId);
    const p2Team = getTeam(manual.p2TeamId);
    if (!p1Team || !p2Team) {
      showToast('Pick both teams before saving.', 'error');
      return;
    }
    if (p1Team.id === p2Team.id) {
      showToast('Both players cannot use the same team.', 'error');
      return;
    }
    const dateValue = $('#manual-date')?.value || manual.date;
    const playedAt = dateInputToISO(dateValue) || new Date().toISOString();
    const match = normalizeMatch({
      id: uid(),
      source: 'manual',
      playedAt,
      createdAt: new Date().toISOString(),
      p1Name: state.playerNames.p1,
      p2Name: state.playerNames.p2,
      p1Team: snapshotTeam(p1Team),
      p2Team: snapshotTeam(p2Team),
      p1Score: manual.p1Score,
      p2Score: manual.p2Score,
      pens: manual.p1Score === manual.p2Score ? manual.pens : null,
      tags: manual.tags,
      note: manual.note
    });
    if (!match) {
      showToast('That result could not be saved. Check the scores and try again.', 'error');
      return;
    }
    state.matches.unshift(match);
    saveState();
    const outcome = matchOutcome(match);
    let message;
    if (match.pens) {
      const winnerName = match.pens === 'p1' ? match.p1Name : match.p2Name;
      message = `${winnerName} wins the shootout after ${match.p1Score}–${match.p2Score}.`;
    } else if (outcome === 'p1') {
      message = `${match.p1Name} wins ${match.p1Score}–${match.p2Score}.`;
    } else if (outcome === 'p2') {
      message = `${match.p2Name} wins ${match.p1Score}–${match.p2Score}.`;
    } else {
      message = `Draw recorded — ${match.p1Score}–${match.p2Score}.`;
    }
    resetManualState();
    renderManualAll();
    renderStats();
    renderDataSummary();
    updateFooter();
    showToast(message, 'success');
  }

  /* ───────────────────────────── Team picker ───────────────────────────── */
  function openTeamPicker(side) {
    if (isSpinning) return;
    const dialog = $('#team-picker-dialog');
    if (!dialog) return;
    if (dialog.open) dialog.close();
    pickerTarget = side;
    pickerQuery = '';
    const search = $('#team-picker-search');
    if (search) search.value = '';
    const title = $('#team-picker-title');
    if (title) title.textContent = `Choose ${state.playerNames[side]}'s team`;
    renderTeamPicker();
    openDialog(dialog);
  }

  function renderTeamPicker() {
    const list = $('#team-picker-list');
    const meta = $('#team-picker-meta');
    if (!list) return;
    const otherId = pickerTarget === 'p1' ? manual.p2TeamId : manual.p1TeamId;
    const query = normalizeText(pickerQuery);
    const teams = [...ALL_TEAMS]
      .sort((a, b) => {
        const rank = leagueRank(a.league) - leagueRank(b.league);
        if (rank !== 0) return rank;
        return a.name.localeCompare(b.name);
      })
      .filter((team) => {
        if (!query) return true;
        return normalizeText(`${team.name} ${team.league} ${team.country} ${team.initials}`).includes(query);
      });
    list.innerHTML = teams.length
      ? teams.map((team) => {
          const disabled = team.id === otherId;
          return `<button type="button" class="picker-item" data-team-id="${escAttr(team.id)}" role="option" aria-selected="false" ${disabled ? 'disabled aria-disabled="true"' : ''}>
            ${crest(team, 34)}
            <span class="picker-item-info">
              <span class="picker-item-name">${esc(team.name)}</span>
              <span class="picker-item-sub">${esc(teamSub(team))}${disabled ? ' · already picked' : ''}</span>
            </span>
            <span class="picker-item-rating">${team.stars.toFixed(1)}★</span>
          </button>`;
        }).join('')
      : `<div class="picker-empty">${icon('search')}<span>No teams found. Try a club, nation or league name.</span></div>`;
    if (meta) {
      const playerName = pickerTarget ? state.playerNames[pickerTarget] : '';
      meta.textContent = `${plural(teams.length, 'team')}${query ? ' matching' : ''}${playerName ? ` · choosing for ${playerName}` : ''}`;
    }
  }

  function selectPickerTeam(teamId) {
    const team = getTeam(teamId);
    if (!team || !pickerTarget) return;
    if (pickerTarget === 'p1') manual.p1TeamId = team.id;
    else manual.p2TeamId = team.id;
    manual.pens = null;
    renderManualAll();
    closeDialog($('#team-picker-dialog'));
  }

  /* ───────────────────────────── Edit & delete ─────────────────────────── */
  function openEditDialog(matchId) {
    const match = state.matches.find((item) => item.id === matchId);
    if (!match) return;
    const dialog = $('#edit-dialog');
    if (!dialog) return;
    if (dialog.open) dialog.close();
    editState = {
      match,
      p1Score: match.p1Score,
      p2Score: match.p2Score,
      pens: match.pens,
      tags: [...match.tags],
      note: match.note,
      date: toDateInputValue(match.playedAt)
    };
    renderEditDialog();
    openDialog(dialog);
  }

  function renderEditDialog() {
    const dialog = $('#edit-dialog');
    if (!dialog || !editState) return;
    const match = editState.match;
    dialog.innerHTML = `<div class="modal-card">
      <div class="modal-head">
        <div>
          <div class="section-kicker">Match history</div>
          <h2 id="edit-title" class="modal-title">Edit Result</h2>
        </div>
        <button type="button" class="icon-btn" data-edit-action="cancel" aria-label="Close edit dialog">${icon('close')}</button>
      </div>
      <div class="edit-teams">
        <div class="edit-team">
          ${crest(match.p1Team, 34)}
          <div class="edit-team-copy"><span>${esc(match.p1Name)}</span><strong>${esc(match.p1Team.name)}</strong></div>
        </div>
        <span class="edit-vs">VS</span>
        <div class="edit-team">
          ${crest(match.p2Team, 34)}
          <div class="edit-team-copy"><span>${esc(match.p2Name)}</span><strong>${esc(match.p2Team.name)}</strong></div>
        </div>
      </div>
      <label class="field date-field">
        <span class="field-label">Date played</span>
        <div class="input-with-icon">
          ${icon('calendar')}
          <input id="edit-date" class="input" type="date" value="${escAttr(editState.date)}">
        </div>
      </label>
      <div id="edit-scoreboard" class="scoreboard">${scoreboardMarkup({
        context: 'edit',
        p1Name: match.p1Name,
        p2Name: match.p2Name,
        p1Team: match.p1Team,
        p2Team: match.p2Team,
        p1Score: editState.p1Score,
        p2Score: editState.p2Score
      })}</div>
      <div id="edit-penalty-panel" class="penalty-panel" hidden></div>
      <div class="form-block">
        <div class="field-label-row"><span class="field-label">Match highlights</span><span class="field-hint">Tap all that apply</span></div>
        <div id="edit-tags" class="chips" role="group" aria-label="Match highlight tags">${tagsMarkup('edit', editState.tags)}</div>
      </div>
      <label class="field note-field">
        <span class="field-label">Match note <span class="optional">optional</span></span>
        <textarea id="edit-note" class="textarea" maxlength="280" rows="3" placeholder="What happened?">${esc(editState.note)}</textarea>
      </label>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-edit-action="cancel">Cancel</button>
        <button type="button" class="btn btn-primary" data-edit-action="save">${icon('check')} Save changes</button>
      </div>
    </div>`;
    renderPenaltyPanel('edit');
  }

  function saveEditMatch() {
    if (!editState) return;
    const match = editState.match;
    const dateValue = $('#edit-date')?.value || editState.date;
    const playedAt = dateInputToISO(dateValue) || match.playedAt;
    const updated = normalizeMatch({
      ...match,
      playedAt,
      p1Score: editState.p1Score,
      p2Score: editState.p2Score,
      pens: editState.p1Score === editState.p2Score ? editState.pens : null,
      tags: editState.tags,
      note: editState.note
    });
    if (!updated) {
      showToast('That match could not be updated. Check the scores and date.', 'error');
      return;
    }
    const index = state.matches.findIndex((item) => item.id === match.id);
    if (index === -1) {
      showToast('That match is no longer in your history.', 'error');
      return;
    }
    state.matches[index] = updated;
    saveState();
    closeDialog($('#edit-dialog'));
    editState = null;
    renderStats();
    renderDataSummary();
    updateFooter();
    showToast('Match updated.', 'success');
    focusHistoryHeading();
  }

  async function deleteMatch(matchId) {
    const match = state.matches.find((item) => item.id === matchId);
    if (!match) return;
    const confirmed = await askConfirm({
      title: 'Delete this match?',
      message: `${match.p1Team.name} ${match.p1Score}–${match.p2Score} ${match.p2Team.name} on ${formatDate(match.playedAt)} will be removed from history and every stat will update. This cannot be undone.`,
      confirmLabel: 'Delete match',
      iconName: 'trash',
      danger: true
    });
    if (!confirmed) return;
    state.matches = state.matches.filter((item) => item.id !== matchId);
    saveState();
    renderStats();
    renderDataSummary();
    updateFooter();
    showToast('Match deleted.', 'success');
    focusHistoryHeading();
  }

  function focusHistoryHeading() {
    const heading = $('#history-title');
    if (!heading) return;
    heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
    setTimeout(() => heading.removeAttribute('tabindex'), 1200);
  }

  /* ───────────────────────────── Stats view ────────────────────────────── */
  function emptyBlockMarkup({ iconName = 'trophy', title, copy, actionHtml = '' }) {
    return `<div class="empty-block">
      <span class="empty-icon">${icon(iconName)}</span>
      <strong>${esc(title)}</strong>
      <p>${esc(copy)}</p>
      ${actionHtml}
    </div>`;
  }

  function formDotsMarkup(sorted, side) {
    const results = lastFive(sorted, side);
    const dots = results.map(({ result, match }) => {
      const scoreFor = side === 'p1' ? match.p1Score : match.p2Score;
      const scoreAgainst = side === 'p1' ? match.p2Score : match.p1Score;
      const opponent = side === 'p1' ? match.p2Team : match.p1Team;
      const resultWord = result === 'win' ? 'Win' : result === 'loss' ? 'Loss' : 'Draw';
      const pensCopy = match.pens ? ' (pens)' : '';
      const title = `${resultWord} ${scoreFor}–${scoreAgainst} vs ${opponent.name}${pensCopy}`;
      return `<span class="form-dot ${result}" title="${escAttr(title)}">${resultLabel(result)}</span>`;
    });
    while (dots.length < 5) {
      dots.push('<span class="form-dot empty" aria-hidden="true">·</span>');
    }
    return dots.join('');
  }

  function renderSummary() {
    const card = $('#summary-card');
    if (!card) return;
    const sorted = sortMatches(state.matches);
    const summary = computeSummary(sorted);
    const streak = currentStreak(sorted);
    const p1 = state.playerNames.p1;
    const p2 = state.playerNames.p2;
    const p1Esc = esc(p1);
    const p2Esc = esc(p2);
    let streakValue = '—';
    let streakLabel = 'No matches yet';
    let streakIcon = '';
    if (streak) {
      streakIcon = icon('flame');
      if (streak.outcome === 'p1' || streak.outcome === 'p2') {
        const owner = streak.outcome === 'p1' ? p1 : p2;
        streakValue = `${streak.count}W`;
        streakLabel = `${owner} · ${streak.count === 1 ? 'win' : 'wins'} in a row`;
      } else {
        streakValue = `${streak.count}D`;
        streakLabel = `${streak.count === 1 ? 'draw' : 'draws'} in a row`;
      }
    }
    const gdClass = summary.p1GD > 0 ? 'positive' : summary.p1GD < 0 ? 'negative' : 'neutral';
    const p1Width = summary.total ? (summary.p1Wins / summary.total) * 100 : 0;
    const drawWidth = summary.total ? (summary.draws / summary.total) * 100 : 0;
    const p2Width = summary.total ? (summary.p2Wins / summary.total) * 100 : 0;
    const splitLabel = `${p1} ${summary.p1WinPct}% wins, ${summary.drawPct}% draws, ${p2} ${summary.p2WinPct}% wins`;
    card.innerHTML = `<div class="card-head summary-head">
        <div>
          <div class="section-kicker">All-time record</div>
          <h2 class="card-title">The Ledger</h2>
        </div>
        <span class="mini-badge">${plural(summary.total, 'match', 'matches')}</span>
      </div>
      <div class="summary-score">
        <div class="summary-player p1">
          <span class="summary-name">${p1Esc}</span>
          <strong>${summary.p1Wins}</strong>
          <span class="summary-label">wins</span>
        </div>
        <div class="summary-draws">
          <span class="summary-draw-count">${summary.draws}</span>
          <span class="summary-label">draws</span>
        </div>
        <div class="summary-player p2">
          <span class="summary-name">${p2Esc}</span>
          <strong>${summary.p2Wins}</strong>
          <span class="summary-label">wins</span>
        </div>
      </div>
      <div class="split-labels">
        <span class="p1">${summary.p1WinPct}%</span>
        <span>${summary.drawPct}% draws</span>
        <span class="p2">${summary.p2WinPct}%</span>
      </div>
      <div class="split-bar" role="img" aria-label="${escAttr(splitLabel)}">
        <span class="p1" style="width:${p1Width}%"></span>
        <span class="draw" style="width:${drawWidth}%"></span>
        <span class="p2" style="width:${p2Width}%"></span>
      </div>
      <div class="summary-metrics">
        <div class="metric">
          <span class="metric-label">${p1Esc} · goals</span>
          <strong>${summary.p1GF}</strong>
          <small>conceded ${summary.p1GA}</small>
        </div>
        <div class="metric">
          <span class="metric-label">${p2Esc} · goals</span>
          <strong>${summary.p2GF}</strong>
          <small>conceded ${summary.p2GA}</small>
        </div>
        <div class="metric">
          <span class="metric-label">Goal difference</span>
          <strong class="${gdClass}">${signed(summary.p1GD)}</strong>
          <small>${p1Esc} ${signed(summary.p1GD)} · ${p2Esc} ${signed(summary.p2GD)}</small>
        </div>
        <div class="metric">
          <span class="metric-label">Current streak</span>
          <strong class="streak-value">${streakIcon}${streakValue}</strong>
          <small>${esc(streakLabel)}</small>
        </div>
      </div>
      <div class="form-panel">
        <div class="form-panel-head">
          <span class="field-label">Last 5 form</span>
          <span class="form-latest">Latest first →</span>
        </div>
        <div class="form-row">
          <span class="form-name p1">${p1Esc}</span>
          <div class="form-dots">${formDotsMarkup(sorted, 'p1')}</div>
        </div>
        <div class="form-row">
          <span class="form-name p2">${p2Esc}</span>
          <div class="form-dots">${formDotsMarkup(sorted, 'p2')}</div>
        </div>
      </div>
      ${summary.total ? '' : `<p class="summary-empty-note">No matches yet — <a href="#draw">spin your first matchup</a> or <a href="#log">log one manually</a>.</p>`}`;
  }

  function emptyRecord() {
    return { matches: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0 };
  }

  function combineRecords(first, second) {
    return {
      matches: first.matches + second.matches,
      wins: first.wins + second.wins,
      draws: first.draws + second.draws,
      losses: first.losses + second.losses,
      gf: first.gf + second.gf,
      ga: first.ga + second.ga
    };
  }

  function computeTeamRecords(filter) {
    const map = new Map();
    const addRecord = (team, side, result, gf, ga) => {
      const key = teamKey(team);
      let entry = map.get(key);
      if (!entry) {
        entry = { team, p1: emptyRecord(), p2: emptyRecord() };
        map.set(key, entry);
      }
      const record = entry[side];
      record.matches += 1;
      record.gf += gf;
      record.ga += ga;
      if (result === 'win') record.wins += 1;
      else if (result === 'loss') record.losses += 1;
      else record.draws += 1;
    };
    for (const match of state.matches) {
      const outcome = matchOutcome(match);
      const p1Result = outcome === 'p1' ? 'win' : outcome === 'p2' ? 'loss' : 'draw';
      const p2Result = outcome === 'p2' ? 'win' : outcome === 'p1' ? 'loss' : 'draw';
      addRecord(match.p1Team, 'p1', p1Result, match.p1Score, match.p2Score);
      addRecord(match.p2Team, 'p2', p2Result, match.p2Score, match.p1Score);
    }
    const rows = [];
    for (const entry of map.values()) {
      const record = filter === 'p1' || filter === 'p2'
        ? entry[filter]
        : combineRecords(entry.p1, entry.p2);
      if (!record.matches) continue;
      rows.push({
        team: entry.team,
        ...record,
        gd: record.gf - record.ga,
        winPct: Math.round((record.wins / record.matches) * 100)
      });
    }
    const byName = (a, b) => a.team.name.localeCompare(b.team.name);
    const sorters = {
      matches: (a, b) => b.matches - a.matches || b.winPct - a.winPct || byName(a, b),
      win: (a, b) => b.winPct - a.winPct || b.matches - a.matches || byName(a, b),
      gd: (a, b) => b.gd - a.gd || b.matches - a.matches || byName(a, b),
      goals: (a, b) => b.gf - a.gf || b.matches - a.matches || byName(a, b),
      name: byName
    };
    return rows.sort(sorters[ui.teamSort] || sorters.matches);
  }

  function renderTeamRecords() {
    const list = $('#team-records-list');
    const count = $('#team-record-count');
    if (!list) return;
    $$('#team-filter [data-team-filter]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.teamFilter === ui.teamFilter));
    });
    const sort = $('#team-sort');
    if (sort) sort.value = ui.teamSort;
    const rows = computeTeamRecords(ui.teamFilter);
    if (count) count.textContent = plural(rows.length, 'team');
    if (!rows.length) {
      const playerName = ui.teamFilter === 'p1' ? state.playerNames.p1 : ui.teamFilter === 'p2' ? state.playerNames.p2 : '';
      list.innerHTML = emptyBlockMarkup({
        iconName: 'shield',
        title: state.matches.length ? 'No records here yet' : 'No team records yet',
        copy: state.matches.length
          ? `No logged team records for ${playerName || 'this filter'}. Try All or log another match.`
          : 'Log a match and every club that takes the pitch gets a record here.',
        actionHtml: state.matches.length ? '' : `<a class="btn btn-primary btn-sm" href="#draw">Spin a matchup</a>`
      });
      return;
    }
    list.innerHTML = rows.map((row) => {
      const gdClass = row.gd > 0 ? 'pos' : row.gd < 0 ? 'neg' : '';
      const sub = ui.teamFilter === 'all'
        ? `${teamSub(row.team)} · ${plural(row.matches, 'match', 'matches')}`
        : `${teamSub(row.team)} · ${state.playerNames[ui.teamFilter]}`;
      return `<div class="team-record-row">
        <div class="tr-main">
          ${crest(row.team, 32)}
          <div class="tr-info">
            <span class="tr-name">${esc(row.team.name)}</span>
            <span class="tr-sub">${esc(sub)}</span>
          </div>
          <div class="tr-win">
            <strong>${row.winPct}%</strong>
            <span>win rate</span>
          </div>
        </div>
        <div class="tr-stats">
          <div class="tr-stat"><span>W</span><strong>${row.wins}</strong></div>
          <div class="tr-stat"><span>D</span><strong>${row.draws}</strong></div>
          <div class="tr-stat"><span>L</span><strong>${row.losses}</strong></div>
          <div class="tr-stat"><span>GF</span><strong>${row.gf}</strong></div>
          <div class="tr-stat"><span>GA</span><strong>${row.ga}</strong></div>
          <div class="tr-stat"><span>GD</span><strong class="${gdClass}">${signed(row.gd)}</strong></div>
        </div>
      </div>`;
    }).join('');
  }

  function matchCardMarkup(match) {
    const outcome = matchOutcome(match);
    const p1Winner = outcome === 'p1';
    const p2Winner = outcome === 'p2';
    let badgeClass = 'draw';
    let badgeText = 'Draw';
    if (p1Winner) {
      badgeClass = 'win';
      badgeText = `${match.p1Name} won`;
    } else if (p2Winner) {
      badgeClass = 'win';
      badgeText = `${match.p2Name} won`;
    }
    if (match.pens) {
      badgeText = `${match.pens === 'p1' ? match.p1Name : match.p2Name} on pens`;
    }
    const teamRow = (side, isWinner) => {
      const team = side === 'p1' ? match.p1Team : match.p2Team;
      const playerName = side === 'p1' ? match.p1Name : match.p2Name;
      const score = side === 'p1' ? match.p1Score : match.p2Score;
      return `<div class="match-team${isWinner ? ` winner ${side}` : ''}">
        ${crest(team, 30)}
        <div class="match-team-copy">
          <span class="match-player-name ${side}">${esc(playerName)}</span>
          <span class="match-team-name">${esc(team.name)}</span>
        </div>
        <span class="match-score">${score}</span>
      </div>`;
    };
    const penLine = match.pens
      ? `<div class="pen-line">${icon('trophy')} ${esc(match.pens === 'p1' ? match.p1Name : match.p2Name)} won the shootout</div>`
      : '';
    const tags = match.tags.length
      ? `<div class="match-tags">${match.tags.map((tag) => `<span class="mini-chip">${esc(tag)}</span>`).join('')}</div>`
      : '';
    const note = match.note ? `<p class="match-note">${esc(match.note)}</p>` : '';
    return `<article class="match-card" data-match-id="${escAttr(match.id)}">
      <div class="match-top">
        <span class="match-date">${icon('calendar')}${esc(formatDate(match.playedAt))}</span>
        <div class="match-top-right">
          <span class="result-badge ${badgeClass}">${esc(badgeText)}</span>
          <span class="source-badge">${match.source === 'manual' ? 'Manual' : 'Spin'}</span>
        </div>
      </div>
      ${teamRow('p1', p1Winner)}
      ${teamRow('p2', p2Winner)}
      ${penLine}
      ${tags}
      ${note}
      <div class="match-actions">
        <button type="button" class="btn btn-ghost" data-history-action="edit" data-match-id="${escAttr(match.id)}">${icon('edit')} Edit</button>
        <button type="button" class="btn btn-ghost btn-delete" data-history-action="delete" data-match-id="${escAttr(match.id)}">${icon('trash')} Delete</button>
      </div>
    </article>`;
  }

  function renderHistory() {
    const list = $('#history-list');
    const count = $('#history-count');
    if (!list) return;
    const search = $('#history-search');
    if (search && document.activeElement !== search && search.value !== ui.historySearch) {
      search.value = ui.historySearch;
    }
    $$('#history-result-filter [data-history-result]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.historyResult === ui.historyResult));
    });
    const sorted = sortMatches(state.matches);
    const query = normalizeText(ui.historySearch.trim());
    const filtered = sorted.filter((match) => {
      if (ui.historyResult !== 'all' && matchOutcome(match) !== ui.historyResult) return false;
      if (!query) return true;
      const haystack = normalizeText([
        match.p1Name,
        match.p2Name,
        match.p1Team.name,
        match.p2Team.name,
        match.p1Team.league,
        match.p2Team.league,
        match.tags.join(' '),
        match.note,
        formatDate(match.playedAt)
      ].join(' '));
      return haystack.includes(query);
    });
    if (count) {
      count.textContent = filtered.length === state.matches.length
        ? plural(state.matches.length, 'match', 'matches')
        : `${filtered.length} of ${state.matches.length}`;
    }
    if (!filtered.length) {
      list.innerHTML = state.matches.length
        ? emptyBlockMarkup({
            iconName: 'search',
            title: 'No matches found',
            copy: 'Try a different search or clear the result filter.',
            actionHtml: '<button type="button" class="btn btn-ghost btn-sm" data-clear-history>Clear filters</button>'
          })
        : emptyBlockMarkup({
            iconName: 'trophy',
            title: 'No matches yet',
            copy: 'Your rivalry starts with the first result. Spin a matchup or log a custom fixture.',
            actionHtml: '<a class="btn btn-primary btn-sm" href="#draw">Spin a matchup</a>'
          });
      return;
    }
    list.innerHTML = filtered.map(matchCardMarkup).join('');
  }

  function renderStats() {
    updateNameLabels();
    renderSummary();
    renderTeamRecords();
    renderHistory();
  }

  /* ───────────────────────────── Settings & data ───────────────────────── */
  function updateNameLabels() {
    const p1 = state.playerNames.p1;
    const p2 = state.playerNames.p2;
    const teamP1 = $('#team-filter-p1');
    const teamP2 = $('#team-filter-p2');
    const historyP1 = $('#history-filter-p1');
    const historyP2 = $('#history-filter-p2');
    if (teamP1) teamP1.textContent = p1;
    if (teamP2) teamP2.textContent = p2;
    if (historyP1) historyP1.textContent = `${p1} won`;
    if (historyP2) historyP2.textContent = `${p2} won`;
  }

  function updateFooter() {
    const footer = $('#footer-match-count');
    if (footer) footer.textContent = `${plural(state.matches.length, 'match', 'matches')} saved`;
  }

  function renderDataSummary() {
    const element = $('#data-summary');
    if (!element) return;
    let bytes = 0;
    try {
      const json = JSON.stringify(state);
      bytes = typeof TextEncoder === 'function' ? new TextEncoder().encode(json).length : json.length * 2;
    } catch (error) {
      bytes = 0;
    }
    element.innerHTML = `<div class="data-stat">
        <strong>${state.matches.length}</strong>
        <span>${state.matches.length === 1 ? 'match' : 'matches'}</span>
      </div>
      <div class="data-stat">
        <strong>${state.usedTeamIds.length}</strong>
        <span>teams drawn</span>
      </div>
      <div class="data-stat">
        <strong>${formatBytes(bytes)}</strong>
        <span>saved data</span>
      </div>`;
  }

  function renderSettings() {
    const p1Input = $('#settings-p1');
    const p2Input = $('#settings-p2');
    if (p1Input) p1Input.value = state.playerNames.p1;
    if (p2Input) p2Input.value = state.playerNames.p2;
    renderDataSummary();
    updateFooter();
    updateInstallUI();
  }

  function saveNames() {
    const p1Input = $('#settings-p1');
    const p2Input = $('#settings-p2');
    const p1 = cleanString(p1Input?.value, 18) || 'Me';
    const p2 = cleanString(p2Input?.value, 18) || 'Brother';
    if (p1.toLowerCase() === p2.toLowerCase()) {
      showToast('Use two different names so the head-to-head stays clear.', 'error');
      return;
    }
    state.playerNames = { p1, p2 };
    saveState();
    renderAll();
    showToast('Player names saved.', 'success');
  }

  function exportBackup() {
    try {
      const payload = {
        app: 'FC Pitch Night',
        version: 1,
        appVersion: APP_VERSION,
        exportedAt: new Date().toISOString(),
        data: state
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `fc-pitch-night-backup-${todayInputValue()}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast('Backup downloaded.', 'success');
    } catch (error) {
      console.warn('FC Pitch Night export failed.', error);
      showToast('The backup could not be created in this browser.', 'error');
    }
  }

  function handleImportFile(file) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast('That backup is too large. Choose a file under 5 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const raw = parsed && typeof parsed === 'object' && parsed.data && typeof parsed.data === 'object'
          ? parsed.data
          : parsed;
        if (!raw || typeof raw !== 'object' || !Array.isArray(raw.matches)) {
          throw new Error('Missing matches array');
        }
        const imported = sanitizeState(raw);
        const confirmed = await askConfirm({
          title: 'Replace current data?',
          message: `This backup contains ${plural(imported.matches.length, 'match', 'matches')}. Importing replaces every current match, player name, filter and no-repeat entry on this device.`,
          confirmLabel: 'Import backup',
          iconName: 'upload',
          danger: true
        });
        if (!confirmed) return;
        state = imported;
        resetDrawState();
        resetManualState({ keepDate: false });
        manualDateInitialised = false;
        ui.teamFilter = 'all';
        ui.teamSort = 'matches';
        ui.historyResult = 'all';
        ui.historySearch = '';
        const historySearch = $('#history-search');
        if (historySearch) historySearch.value = '';
        applyFiltersToUI();
        saveState();
        renderAll();
        showToast(`Backup restored — ${plural(imported.matches.length, 'match', 'matches')}.`, 'success');
      } catch (error) {
        console.warn('FC Pitch Night import failed.', error);
        showToast('That file is not a valid FC Pitch Night backup.', 'error');
      }
    };
    reader.onerror = () => showToast('That file could not be read.', 'error');
    reader.readAsText(file);
  }

  async function clearAllData() {
    const confirmed = await askConfirm({
      title: 'Erase everything?',
      message: 'Every match, player name, filter and no-repeat entry will be deleted from this device. Export a backup first if you might want it back. This cannot be undone.',
      confirmLabel: 'Erase data',
      iconName: 'trash',
      danger: true
    });
    if (!confirmed) return;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.warn('FC Pitch Night could not clear local storage.', error);
    }
    state = defaultState();
    resetDrawState();
    resetManualState({ keepDate: false });
    manualDateInitialised = false;
    ui.teamFilter = 'all';
    ui.teamSort = 'matches';
    ui.historyResult = 'all';
    ui.historySearch = '';
    const historySearch = $('#history-search');
    if (historySearch) historySearch.value = '';
    saveState();
    applyFiltersToUI();
    renderAll();
    showToast('All app data erased.', 'success');
  }

  async function resetDrawnTeams() {
    if (!state.usedTeamIds.length) {
      showToast('No drawn teams to reset yet.', 'info');
      return;
    }
    const count = state.usedTeamIds.length;
    const confirmed = await askConfirm({
      title: 'Reset drawn teams?',
      message: `${plural(count, 'team')} will be available to draw again. Your match history and stats are untouched.`,
      confirmLabel: 'Reset drawn',
      iconName: 'rotate',
      danger: false
    });
    if (!confirmed) return;
    state.usedTeamIds = [];
    saveState();
    updatePoolUI();
    showToast(`${plural(count, 'team')} back in the pool.`, 'success');
  }

  function toggleFilters() {
    ui.filtersOpen = !ui.filtersOpen;
    const body = $('#filters-body');
    const toggle = $('#filters-toggle');
    if (body) body.hidden = !ui.filtersOpen;
    if (toggle) {
      toggle.setAttribute('aria-expanded', String(ui.filtersOpen));
      toggle.setAttribute('aria-label', ui.filtersOpen ? 'Collapse draw filters' : 'Expand draw filters');
    }
  }

  /* ───────────────────────────── Events ────────────────────────────────── */
  function bind(id, eventName, handler) {
    const element = document.getElementById(id);
    if (element) element.addEventListener(eventName, handler);
  }

  function onStarInput(event) {
    const minInput = $('#min-stars');
    const maxInput = $('#max-stars');
    if (!minInput || !maxInput) return;
    let min = Number(minInput.value);
    let max = Number(maxInput.value);
    if (min > max) {
      if (event.target === minInput) {
        max = min;
        maxInput.value = String(max);
      } else {
        min = max;
        minInput.value = String(min);
      }
    }
    state.filters.minStars = min;
    state.filters.maxStars = max;
    updateRangeFills();
    updatePoolUI();
    scheduleSave();
  }

  function onDocumentClick(event) {
    if (!(event.target instanceof Element)) return;
    const scoreButton = event.target.closest('[data-score-step]');
    if (scoreButton) {
      event.preventDefault();
      adjustScore(scoreButton.dataset.context, scoreButton.dataset.side, Number(scoreButton.dataset.delta));
      return;
    }
    const penaltyButton = event.target.closest('[data-pen-value]');
    if (penaltyButton) {
      event.preventDefault();
      setPenalty(penaltyButton.dataset.penContext, penaltyButton.dataset.penValue);
      return;
    }
    const tagButton = event.target.closest('[data-tag-context]');
    if (tagButton) {
      event.preventDefault();
      toggleTag(tagButton.dataset.tagContext, tagButton.dataset.tagValue);
      return;
    }
    const vetoButton = event.target.closest('[data-veto]');
    if (vetoButton) {
      event.preventDefault();
      vetoTeam(vetoButton.dataset.veto);
      return;
    }
    const historyButton = event.target.closest('[data-history-action]');
    if (historyButton) {
      event.preventDefault();
      const matchId = historyButton.dataset.matchId;
      if (historyButton.dataset.historyAction === 'edit') openEditDialog(matchId);
      else if (historyButton.dataset.historyAction === 'delete') deleteMatch(matchId);
      return;
    }
    const editButton = event.target.closest('[data-edit-action]');
    if (editButton) {
      event.preventDefault();
      if (editButton.dataset.editAction === 'save') saveEditMatch();
      else {
        closeDialog($('#edit-dialog'));
        editState = null;
      }
      return;
    }
    const pickerItem = event.target.closest('.picker-item[data-team-id]');
    if (pickerItem && $('#team-picker-dialog')?.contains(pickerItem)) {
      event.preventDefault();
      selectPickerTeam(pickerItem.dataset.teamId);
      return;
    }
    const teamFilterButton = event.target.closest('#team-filter [data-team-filter]');
    if (teamFilterButton) {
      event.preventDefault();
      ui.teamFilter = teamFilterButton.dataset.teamFilter;
      renderTeamRecords();
      return;
    }
    const historyFilterButton = event.target.closest('#history-result-filter [data-history-result]');
    if (historyFilterButton) {
      event.preventDefault();
      ui.historyResult = historyFilterButton.dataset.historyResult;
      renderHistory();
      return;
    }
    const clearHistory = event.target.closest('[data-clear-history]');
    if (clearHistory) {
      event.preventDefault();
      ui.historySearch = '';
      ui.historyResult = 'all';
      const search = $('#history-search');
      if (search) search.value = '';
      renderHistory();
    }
  }

  function bindStaticEvents() {
    bind('spin-btn', 'click', spinMatchup);
    bind('swap-btn', 'click', swapSides);
    bind('save-draw-btn', 'click', saveDrawMatch);
    bind('filters-toggle', 'click', toggleFilters);
    bind('league-filter', 'change', (event) => {
      state.filters.league = event.target.value;
      scheduleSave();
      updatePoolUI();
    });
    bind('min-stars', 'input', onStarInput);
    bind('max-stars', 'input', onStarInput);
    bind('no-repeats', 'change', (event) => {
      state.filters.noRepeats = event.target.checked;
      scheduleSave();
      updatePoolUI();
    });
    bind('reset-used', 'click', resetDrawnTeams);
    bind('draw-note', 'input', (event) => {
      draw.note = event.target.value;
      draw.justSaved = false;
      updateDrawSyncBadge();
    });
    bind('manual-pick-p1', 'click', () => openTeamPicker('p1'));
    bind('manual-pick-p2', 'click', () => openTeamPicker('p2'));
    bind('manual-date', 'change', (event) => {
      if (event.target.value) manual.date = event.target.value;
    });
    bind('manual-note', 'input', (event) => {
      manual.note = event.target.value;
    });
    bind('save-manual-btn', 'click', saveManualMatch);
    bind('names-form', 'submit', (event) => {
      event.preventDefault();
      saveNames();
    });
    bind('export-btn', 'click', exportBackup);
    bind('import-btn', 'click', () => $('#import-file')?.click());
    bind('import-file', 'change', (event) => {
      const file = event.target.files && event.target.files[0];
      handleImportFile(file);
      event.target.value = '';
    });
    bind('clear-data-btn', 'click', clearAllData);
    bind('team-picker-close', 'click', () => closeDialog($('#team-picker-dialog')));
    bind('team-picker-search', 'input', (event) => {
      pickerQuery = event.target.value;
      renderTeamPicker();
    });
    bind('team-sort', 'change', (event) => {
      ui.teamSort = event.target.value;
      renderTeamRecords();
    });
    bind('history-search', 'input', (event) => {
      ui.historySearch = event.target.value;
      renderHistory();
    });
    const pickerDialog = $('#team-picker-dialog');
    if (pickerDialog) {
      pickerDialog.addEventListener('close', () => {
        pickerTarget = null;
      });
    }
    const editDialog = $('#edit-dialog');
    if (editDialog) {
      editDialog.addEventListener('input', (event) => {
        if (event.target.id === 'edit-note' && editState) editState.note = event.target.value;
      });
      editDialog.addEventListener('change', (event) => {
        if (event.target.id === 'edit-date' && editState) editState.date = event.target.value;
      });
      editDialog.addEventListener('close', () => {
        if (!editDialog.open) editState = null;
      });
    }
    document.addEventListener('click', onDocumentClick);
    window.addEventListener('pagehide', () => {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
        saveState();
      }
    });
  }

  function renderAll() {
    updateNameLabels();
    renderPlayerCards();
    renderDrawRecorder({ syncFields: true });
    renderManualAll();
    renderStats();
    renderSettings();
    updatePoolUI();
    updateSaveButtons();
    updateFooter();
  }

  function init() {
    state = loadState();
    applyFiltersToUI();
    bindStaticEvents();
    setupDialogBackdrops();
    setupNetwork();
    setupInstall();
    setupServiceWorker();
    setupTabs();
    renderAll();
    activateTab(currentTabFromHash(), { scroll: false });
    if (storageLoadError) {
      showToast('Saved data could not be read. The app started fresh.', 'error', 5000);
    }
    if (!ALL_TEAMS.length) {
      showToast('The team database did not load. Reload the app to try again.', 'error', 6000);
    }
  }

  init();
})();
