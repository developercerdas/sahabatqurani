const MUROJAAH_STORAGE_PREFIX = 'mushaf_cerdas_murojaah_v1_';
const DAY_MS = 24 * 60 * 60 * 1000;

function getTodayStr(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function defaultState() {
  return {
    targetDaily: 2,
    dailyCompleted: {},
    items: {},
    pageItems: {},
    lastMurojaah: null,
  };
}

export function loadMurojaahStore(profileId = 1) {
  try {
    const raw = localStorage.getItem(`${MUROJAAH_STORAGE_PREFIX}${profileId}`);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return {
      targetDaily: [1, 2, 3, 5].includes(Number(parsed.targetDaily))
        ? Number(parsed.targetDaily)
        : 2,
      dailyCompleted:
        parsed.dailyCompleted && typeof parsed.dailyCompleted === 'object'
          ? parsed.dailyCompleted
          : {},
      items: parsed.items && typeof parsed.items === 'object' ? parsed.items : {},
      pageItems:
        parsed.pageItems && typeof parsed.pageItems === 'object' ? parsed.pageItems : {},
      lastMurojaah: parsed.lastMurojaah || null,
    };
  } catch {
    return defaultState();
  }
}

export function saveMurojaahStore(profileId = 1, data) {
  try {
    localStorage.setItem(`${MUROJAAH_STORAGE_PREFIX}${profileId}`, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function getComputedItemStatus(entry, now = Date.now()) {
  if (!entry || !entry.memorized) return null;
  if (entry.status === 'weak') return 'weak';
  if (!entry.nextReviewAt || now >= entry.nextReviewAt) return 'due';
  return 'strong';
}

export function formatDaysUntilReview(entry, now = Date.now()) {
  const status = getComputedItemStatus(entry, now);
  if (!status) return '';
  if (status === 'weak') return 'Perlu diulang';
  if (status === 'due') return 'Jatuh tempo hari ini';
  const days = Math.max(1, Math.ceil((entry.nextReviewAt - now) / DAY_MS));
  return `Ulang ${days} hari lagi`;
}

export function toggleSurahMemorized(profileId, surahId) {
  const store = loadMurojaahStore(profileId);
  const key = String(surahId);
  const current = store.items[key];
  if (current?.memorized) {
    delete store.items[key];
  } else {
    store.items[key] = {
      memorized: true,
      status: 'due',
      lastReviewedAt: null,
      nextReviewAt: Date.now(),
      passCount: 0,
      failCount: 0,
    };
  }
  saveMurojaahStore(profileId, store);
  return Boolean(store.items[key]?.memorized);
}

export function togglePageMemorized(profileId, pageNumber) {
  const store = loadMurojaahStore(profileId);
  const key = String(pageNumber);
  const current = store.pageItems[key];
  if (current?.memorized) {
    delete store.pageItems[key];
  } else {
    store.pageItems[key] = {
      memorized: true,
      status: 'due',
      lastReviewedAt: null,
      nextReviewAt: Date.now(),
      passCount: 0,
      failCount: 0,
    };
  }
  saveMurojaahStore(profileId, store);
  return Boolean(store.pageItems[key]?.memorized);
}

export function markSurahsMemorizedBulk(profileId, surahIds = [], memorized = true) {
  const store = loadMurojaahStore(profileId);
  const now = Date.now();
  for (const id of surahIds) {
    const key = String(id);
    if (!memorized) {
      delete store.items[key];
    } else if (!store.items[key]?.memorized) {
      store.items[key] = {
        memorized: true,
        status: 'due',
        lastReviewedAt: null,
        nextReviewAt: now,
        passCount: 0,
        failCount: 0,
      };
    }
  }
  saveMurojaahStore(profileId, store);
  return store;
}

export function setMurojaahDailyTarget(profileId, target) {
  const store = loadMurojaahStore(profileId);
  store.targetDaily = [1, 2, 3, 5].includes(Number(target)) ? Number(target) : 2;
  saveMurojaahStore(profileId, store);
  return store.targetDaily;
}

export function recordMurojaahResult(
  profileId,
  { surahIds = [], pageNumbers = [], passed = true, autoEnroll = true, lastMeta = null } = {}
) {
  const store = loadMurojaahStore(profileId);
  const now = Date.now();
  const today = getTodayStr();
  store.dailyCompleted[today] = (store.dailyCompleted[today] || 0) + 1;

  const updateMap = (mapObj, rawKey) => {
    const id = Number(rawKey);
    if (!id) return;
    const key = String(id);
    const prev = mapObj[key];
    if (!prev?.memorized && !autoEnroll) return;

    if (passed) {
      const nextPass = (prev?.passCount || 0) + 1;
      const intervalDays = Math.min(14, 3 + (nextPass - 1) * 2);
      mapObj[key] = {
        memorized: true,
        status: 'strong',
        lastReviewedAt: now,
        nextReviewAt: now + intervalDays * DAY_MS,
        passCount: nextPass,
        failCount: prev?.failCount || 0,
      };
    } else {
      mapObj[key] = {
        memorized: true,
        status: 'weak',
        lastReviewedAt: now,
        nextReviewAt: now + DAY_MS,
        passCount: prev?.passCount || 0,
        failCount: (prev?.failCount || 0) + 1,
      };
    }
  };

  for (const rawId of surahIds) updateMap(store.items, rawId);
  for (const rawPg of pageNumbers) updateMap(store.pageItems, rawPg);

  if (lastMeta) {
    store.lastMurojaah = { ...lastMeta, at: now };
  }

  saveMurojaahStore(profileId, store);
  return store;
}

export function getMurojaahSummary(profileId, surahs = []) {
  const store = loadMurojaahStore(profileId);
  const now = Date.now();
  const todayCount = store.dailyCompleted[getTodayStr()] || 0;
  const surahMap = new Map(surahs.map((s) => [s.id, s]));

  const memorizedList = [];
  const dueList = [];
  let strongCount = 0;
  let weakCount = 0;
  let dueCount = 0;

  for (const [idStr, entry] of Object.entries(store.items)) {
    if (!entry?.memorized) continue;
    const id = Number(idStr);
    const surah = surahMap.get(id);
    const computed = getComputedItemStatus(entry, now);
    const item = {
      surahId: id,
      surah,
      entry,
      computed,
      statusLabel: formatDaysUntilReview(entry, now),
    };
    memorizedList.push(item);
    if (computed === 'strong') strongCount++;
    else if (computed === 'weak') {
      weakCount++;
      dueList.push(item);
    } else {
      dueCount++;
      dueList.push(item);
    }
  }

  // Prioritaskan yang statusnya 'weak' (merah) lalu 'due' (kuning)
  dueList.sort((a, b) => {
    if (a.computed !== b.computed) return a.computed === 'weak' ? -1 : 1;
    return a.surahId - b.surahId;
  });
  memorizedList.sort((a, b) => a.surahId - b.surahId);

  return {
    todayCount,
    targetDaily: store.targetDaily,
    memorizedCount: memorizedList.length,
    memorizedPagesCount: Object.values(store.pageItems).filter((p) => p?.memorized).length,
    dueTotal: weakCount + dueCount,
    weakCount,
    dueCount,
    strongCount,
    memorizedList,
    dueList,
    lastMurojaah: store.lastMurojaah,
    itemsMap: store.items,
    pageItemsMap: store.pageItems,
  };
}
