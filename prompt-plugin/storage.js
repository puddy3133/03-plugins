(function (root) {
  const STORAGE_KEY = "promptPluginItems";
  const SETTINGS_KEY = "promptPluginSettings";
  const DELETED_KEY = "promptPluginDeletedIds";

  let syncDebounceTimer = null;

  const defaultSettings = {
    shortcutExpansionEnabled: true,
    shortcutTrigger: "@"
  };

  const supportedShortcutTriggers = ["@", "/", ";", "#"];

  const categoryGroups = {
    "提示词": "提示词",
    "任务": "任务",
    "思考": "思考",
    "其他": "其他",
    "常用语": "任务",
    "AI工作": "任务",
    "AI方法": "思考",
    "AI 与机器学习": "思考",
    "AI安全": "思考",
    "AI学习": "思考",
    "AI教育": "思考",
    "AI内容": "提示词",
    "AI营销": "任务",
    "AI编程": "任务",
    "AI生活": "任务",
    "AI思考": "思考",
    "DevOps 与 SRE": "任务",
    "Legacy Prompts": "提示词",
    "产品策略": "思考",
    "写作内容": "提示词",
    "学习研究": "思考",
    "医疗健康": "任务",
    "工业与汽车": "任务",
    "效率任务": "任务",
    "数据分析": "任务",
    "设计开发": "任务",
    "法律合规": "思考",
    "游戏开发": "任务",
    "知识文档": "提示词",
    "翻译本地化": "提示词",
    "音视频": "提示词",
    "项目管理": "任务",
    "创意角色扮演": "提示词",
    "UI 与界面": "提示词",
    "海报与排版": "提示词",
    "摄影与写真": "提示词",
    "插画与艺术": "提示词",
    "图表与信息可视化": "提示词",
    "商品与电商": "任务",
    "品牌与标识": "提示词",
    "人物与角色": "提示词",
    "场景与叙事": "提示词",
    "历史与古风题材": "提示词",
    "建筑与空间": "提示词",
    "文案与出版物": "提示词",
    "其他应用场景": "其他",
    "生图提示词": "提示词",
    "图像创作": "提示词",
    "甯哥敤璇?": "任务",
    "AI宸ヤ綔": "任务",
    "AI鏂规硶": "思考",
    "AI 涓庢満鍣ㄥ涔?": "思考",
    "AI瀹夊叏": "思考",
    "AI瀛︿範": "思考",
    "AI鏁欒偛": "思考",
    "AI鍐呭": "提示词",
    "AI钀ラ攢": "任务",
    "AI缂栫▼": "任务",
    "AI鐢熸椿": "任务",
    "AI鎬濊€?": "思考",
    "DevOps 涓?SRE": "任务",
    "浜у搧绛栫暐": "思考",
    "鍐欎綔鍐呭": "提示词",
    "瀛︿範鐮旂┒": "思考",
    "鍖荤枟鍋ュ悍": "任务",
    "宸ヤ笟涓庢苯杞?": "任务",
    "鏁堢巼浠诲姟": "任务",
    "鏁版嵁鍒嗘瀽": "任务",
    "璁捐寮€鍙?": "任务",
    "娉曞緥鍚堣": "思考",
    "娓告垙寮€鍙?": "任务",
    "鐭ヨ瘑鏂囨。": "提示词",
    "缈昏瘧鏈湴鍖?": "提示词",
    "闊宠棰?": "提示词",
    "椤圭洰绠＄悊": "任务",
    "鍒涙剰瑙掕壊鎵紨": "提示词",
    "UI 涓庣晫闈?": "提示词",
    "娴锋姤涓庢帓鐗?": "提示词",
    "鎽勫奖涓庡啓鐪?": "提示词",
    "鎻掔敾涓庤壓鏈?": "提示词",
    "鍥捐〃涓庝俊鎭彲瑙嗗寲": "提示词",
    "鍟嗗搧涓庣數鍟?": "任务",
    "鍝佺墝涓庢爣璇?": "提示词",
    "浜虹墿涓庤鑹?": "提示词",
    "鍦烘櫙涓庡彊浜?": "提示词",
    "鍘嗗彶涓庡彜椋庨鏉?": "提示词",
    "寤虹瓚涓庣┖闂?": "提示词",
    "鏂囨涓庡嚭鐗堢墿": "提示词",
    "鍏朵粬搴旂敤鍦烘櫙": "其他",
    "鐢熷浘鎻愮ず璇?": "提示词",
    "鍥惧儚鍒涗綔": "提示词"
  };

  const defaultItems = [
    {
      id: "seed-summarize",
      title: "总结内容",
      content: "请总结以下内容，提炼核心观点、关键信息和可执行建议，并用简洁中文输出。",
      category: "任务",
      promptType: "text",
      shortcut: "sum",
      tags: ["总结", "中文"],
      favorite: true,
      usageCount: 0,
      createdAt: "2026-05-18T00:00:00.000Z",
      updatedAt: "2026-05-18T00:00:00.000Z"
    },
    {
      id: "seed-polish",
      title: "润色表达",
      content: "请在不改变原意的前提下润色下面这段文字，让表达更自然、清晰、有说服力。",
      category: "提示词",
      promptType: "text",
      shortcut: "polish",
      tags: ["写作", "润色"],
      favorite: true,
      usageCount: 0,
      createdAt: "2026-05-18T00:00:00.000Z",
      updatedAt: "2026-05-18T00:00:00.000Z"
    },
    {
      id: "seed-reply",
      title: "收到，稍后处理",
      content: "收到，我先看一下，稍后给你反馈。",
      category: "任务",
      promptType: "text",
      shortcut: "later",
      tags: ["回复"],
      favorite: false,
      usageCount: 0,
      createdAt: "2026-05-18T00:00:00.000Z",
      updatedAt: "2026-05-18T00:00:00.000Z"
    },
    {
      id: "seed-extract",
      title: "提取要点",
      content: "请从以下内容中提取关键信息，并按 1) 核心主题 2) 主要观点 3) 关键事实 4) 行动建议 输出。",
      category: "思考",
      promptType: "text",
      shortcut: "extract",
      tags: ["提取", "结构化"],
      favorite: false,
      usageCount: 0,
      createdAt: "2026-05-18T00:00:00.000Z",
      updatedAt: "2026-05-18T00:00:00.000Z"
    }
  ];

  function debounceSync() {
    if (syncDebounceTimer) {
      clearTimeout(syncDebounceTimer);
    }
    syncDebounceTimer = setTimeout(async () => {
      syncDebounceTimer = null;
      if (root.QuickPromptSync) {
        try {
          await root.QuickPromptSync.fullSync();
        } catch (error) {
          // Ignore sync errors during local edits.
        }
      }
    }, 500);
  }

  function getAllSeedItems() {
    const yaoSeedItems = Array.isArray(root.QuickPromptYaoSeedItems) ? root.QuickPromptYaoSeedItems : [];
    const imageSeedItems = Array.isArray(root.QuickPromptImageSeedItems) ? root.QuickPromptImageSeedItems : [];
    const curatedSeedItems = Array.isArray(root.QuickPromptCuratedSeedItems) ? root.QuickPromptCuratedSeedItems : [];
    const aiBoostSeedItems = Array.isArray(root.QuickPromptAiBoostSeedItems) ? root.QuickPromptAiBoostSeedItems : [];
    return defaultItems.concat(yaoSeedItems, imageSeedItems, curatedSeedItems, aiBoostSeedItems);
  }

  function getFromStorage(keys) {
    return chrome.storage.local.get(keys);
  }

  function setToStorage(values) {
    return chrome.storage.local.set(values);
  }

  async function markItemsDirty(ids) {
    if (!root.QuickPromptSync || !Array.isArray(ids) || !ids.length) {
      return;
    }
    const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
    for (const id of uniqueIds) {
      await root.QuickPromptSync.markDirty(id);
    }
  }

  function normalizeTags(tags) {
    if (Array.isArray(tags)) {
      return tags.map((tag) => String(tag).trim()).filter(Boolean);
    }
    return String(tags || "")
      .split(/[,\uFF0C]/)
      .map((tag) => tag.trim())
      .filter(Boolean);
  }

  function normalizeShortcut(shortcut) {
    return String(shortcut || "")
      .trim()
      .replace(/[\^@/;#]+$/g, "");
  }

  function normalizeShortcutTrigger(trigger) {
    const value = String(trigger || "").trim();
    return supportedShortcutTriggers.includes(value) ? value : "@";
  }

  function normalizeCategory(item) {
    const rawCategory = String(item.category || "").trim();
    return categoryGroups[rawCategory] || "其他";
  }

  function normalizePromptType(promptType) {
    const rawType = String(promptType || "").trim().toLowerCase();
    if (["text", "文本", "鏂囨湰"].includes(rawType)) {
      return "text";
    }
    if (["image", "生图", "图片", "鐢熷浘", "鍥剧墖"].includes(rawType)) {
      return "image";
    }
    if (["video", "生视频", "视频", "鐢熻棰?", "瑙嗛"].includes(rawType)) {
      return "video";
    }
    return "text";
  }

  function normalizeItem(item) {
    const now = new Date().toISOString();
    const promptType = normalizePromptType(item.promptType);
    const normalized = {
      id: item.id || `prompt-${Date.now()}-${Math.random().toString(16).slice(2)}`,
      title: String(item.title || "").trim(),
      content: String(item.content || ""),
      category: normalizeCategory(item),
      promptType,
      shortcut: normalizeShortcut(item.shortcut),
      tags: normalizeTags(item.tags),
      favorite: Boolean(item.favorite),
      usageCount: Number.isFinite(Number(item.usageCount)) ? Number(item.usageCount) : 0,
      createdAt: item.createdAt || now,
      updatedAt: item.updatedAt || now
    };

    const thumbnailUrl = String(
      item.previewImage?.thumbnailUrl ||
      item.previewImage?.fullUrl ||
      item.thumbnailUrl ||
      ""
    ).trim();

    if (thumbnailUrl) {
      normalized.previewImage = {
        thumbnailUrl,
        fullUrl: String(item.previewImage?.fullUrl || thumbnailUrl),
        alt: String(item.previewImage?.alt || item.title || "")
      };
    }

    if (item.source && typeof item.source === "object") {
      normalized.source = Object.assign({}, item.source);
    }

    if (item.lastUsedAt) {
      normalized.lastUsedAt = item.lastUsedAt;
    }

    return normalized;
  }

  async function ensureSeedData() {
    const result = await getFromStorage([STORAGE_KEY, SETTINGS_KEY]);
    const updates = {};

    if (!Array.isArray(result[STORAGE_KEY])) {
      updates[STORAGE_KEY] = getAllSeedItems().map(normalizeItem);
    }

    if (!result[SETTINGS_KEY]) {
      updates[SETTINGS_KEY] = defaultSettings;
    }

    if (Object.keys(updates).length > 0) {
      await setToStorage(updates);
    }
  }

  async function getItems() {
    await ensureSeedData();
    const result = await getFromStorage(STORAGE_KEY);
    return Array.isArray(result[STORAGE_KEY]) ? result[STORAGE_KEY].map(normalizeItem) : [];
  }

  async function saveItems(items) {
    const normalized = items.map(normalizeItem);
    await setToStorage({ [STORAGE_KEY]: normalized });
    return normalized;
  }

  async function replaceItems(items, options = {}) {
    const previousItems = await getItems();
    const normalized = items.map(normalizeItem);
    const nextIds = new Set(normalized.map((item) => item.id));
    const removedIds = previousItems.map((item) => item.id).filter((id) => !nextIds.has(id));

    await setToStorage({ [STORAGE_KEY]: normalized });

    if (removedIds.length) {
      await addDeletedIds(removedIds);
    }

    const restoredIds = normalized.map((item) => item.id);
    if (restoredIds.length) {
      await removeDeletedIds(restoredIds);
    }

    if (options.markDirty) {
      await markItemsDirty(restoredIds.concat(removedIds));
      debounceSync();
    }

    return normalized;
  }

  async function getSettings() {
    await ensureSeedData();
    const result = await getFromStorage(SETTINGS_KEY);
    return Object.assign({}, defaultSettings, result[SETTINGS_KEY] || {});
  }

  async function saveSettings(settings) {
    const nextSettings = Object.assign({}, defaultSettings, settings || {});
    nextSettings.shortcutTrigger = normalizeShortcutTrigger(nextSettings.shortcutTrigger);
    await setToStorage({ [SETTINGS_KEY]: nextSettings });
    return nextSettings;
  }

  async function resetSeedData() {
    return replaceItems(getAllSeedItems(), { markDirty: true });
  }

  async function upsertItem(item) {
    const items = await getItems();
    const normalized = normalizeItem(Object.assign({}, item, { updatedAt: new Date().toISOString() }));
    const existingIndex = items.findIndex((candidate) => candidate.id === normalized.id);

    if (existingIndex >= 0) {
      items[existingIndex] = Object.assign({}, items[existingIndex], normalized);
    } else {
      items.unshift(normalized);
    }

    const result = await saveItems(items);

    if (root.QuickPromptSync) {
      await root.QuickPromptSync.markDirty(normalized.id);
    }
    debounceSync();

    return result;
  }

  async function deleteItem(id) {
    const items = await getItems();
    const result = await saveItems(items.filter((item) => item.id !== id));

    await addDeletedId(id);

    if (root.QuickPromptSync) {
      await root.QuickPromptSync.markDirty(id);
    }
    debounceSync();

    return result;
  }

  async function getDeletedIds() {
    const result = await chrome.storage.local.get(DELETED_KEY);
    return result[DELETED_KEY] || [];
  }

  async function addDeletedId(id) {
    const deletedIds = await getDeletedIds();
    if (!deletedIds.includes(id)) {
      deletedIds.push(id);
      await chrome.storage.local.set({ [DELETED_KEY]: deletedIds });
    }
  }

  async function addDeletedIds(ids) {
    if (!ids.length) return;
    const deletedIds = await getDeletedIds();
    const next = deletedIds.slice();
    for (const id of ids) {
      if (id && !next.includes(id)) {
        next.push(id);
      }
    }
    await chrome.storage.local.set({ [DELETED_KEY]: next });
  }

  async function removeDeletedId(id) {
    const deletedIds = await getDeletedIds();
    const next = deletedIds.filter((did) => did !== id);
    await chrome.storage.local.set({ [DELETED_KEY]: next });
  }

  async function removeDeletedIds(ids) {
    if (!ids.length) return;
    const deletedIds = await getDeletedIds();
    const removeSet = new Set(ids);
    const next = deletedIds.filter((did) => !removeSet.has(did));
    await chrome.storage.local.set({ [DELETED_KEY]: next });
  }

  async function recordUsage(id) {
    const items = await getItems();
    const now = new Date().toISOString();
    const nextItems = items.map((item) => {
      if (item.id !== id) {
        return item;
      }
      return Object.assign({}, item, {
        usageCount: Number(item.usageCount || 0) + 1,
        lastUsedAt: now
      });
    });

    await saveItems(nextItems);

    if (root.QuickPromptSync) {
      await root.QuickPromptSync.markDirty(id);
    }
    debounceSync();

    return nextItems.find((item) => item.id === id) || null;
  }

  async function findByShortcut(shortcut) {
    const cleanShortcut = normalizeShortcut(shortcut);
    if (!cleanShortcut) {
      return null;
    }
    const items = await getItems();
    return items.find((item) => item.shortcut === cleanShortcut) || null;
  }

  root.QuickPromptStore = {
    STORAGE_KEY,
    SETTINGS_KEY,
    DELETED_KEY,
    defaultItems,
    getAllSeedItems,
    ensureSeedData,
    resetSeedData,
    getItems,
    saveItems,
    replaceItems,
    getSettings,
    saveSettings,
    upsertItem,
    deleteItem,
    recordUsage,
    findByShortcut,
    getDeletedIds,
    addDeletedId,
    addDeletedIds,
    removeDeletedId,
    removeDeletedIds,
    normalizeItem,
    normalizeTags,
    normalizeShortcut,
    normalizeShortcutTrigger,
    normalizeCategory,
    normalizePromptType
  };
})(globalThis);
