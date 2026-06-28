const state = {
  items: [],
  settings: {},
  selectedId: null,
  query: "",
  category: "全部",
  previewId: null,
  categories: []
};

const CATEGORY_ORDER = ["\u63d0\u793a\u8bcd", "\u4efb\u52a1", "\u601d\u8003", "\u5176\u4ed6"];

const elements = {
  mainView: document.getElementById("mainView"),
  settingsPage: document.getElementById("settingsPage"),
  openSettingsButton: document.getElementById("openSettingsButton"),
  backToMainButton: document.getElementById("backToMainButton"),
  searchInput: document.getElementById("searchInput"),
  shortcutToggle: document.getElementById("shortcutToggle"),
  triggerOptions: document.getElementById("triggerOptions"),
  categoryTabs: document.getElementById("categoryTabs"),
  panelLayout: document.getElementById("panelLayout"),
  promptList: document.getElementById("promptList"),
  editorDialog: document.getElementById("editorDialog"),
  editorForm: document.getElementById("editorForm"),
  toast: document.getElementById("toast"),
  editorTitle: document.getElementById("editorTitle"),
  itemId: document.getElementById("itemId"),
  titleInput: document.getElementById("titleInput"),
  categoryInput: document.getElementById("categoryInput"),
  categorySelectedLabel: document.getElementById("categorySelectedLabel"),
  categoryMenuButton: document.getElementById("categoryMenuButton"),
  categoryMenu: document.getElementById("categoryMenu"),
  typeTextInput: document.getElementById("typeTextInput"),
  typeImageInput: document.getElementById("typeImageInput"),
  typeVideoInput: document.getElementById("typeVideoInput"),
  shortcutInput: document.getElementById("shortcutInput"),
  tagsInput: document.getElementById("tagsInput"),
  contentInput: document.getElementById("contentInput"),
  thumbnailUrlField: document.getElementById("thumbnailUrlField"),
  thumbnailUrlInput: document.getElementById("thumbnailUrlInput"),
  favoriteToggle: document.getElementById("favoriteToggle"),
  deleteButton: document.getElementById("deleteButton"),
  cancelButton: document.getElementById("cancelButton"),
  copyButton: document.getElementById("copyButton"),
  newItemButton: document.getElementById("newItemButton"),
  exportButton: document.getElementById("exportButton"),
  importInput: document.getElementById("importInput"),
  resetSeedsButton: document.getElementById("resetSeedsButton"),
  statusLine: document.getElementById("statusLine"),
  imagePreviewOverlay: document.getElementById("imagePreviewOverlay"),
  previewImage: document.getElementById("previewImage"),
  previewTitle: document.getElementById("previewTitle"),
  previewMeta: document.getElementById("previewMeta"),
  previewPrompt: document.getElementById("previewPrompt"),
  closePreviewButton: document.getElementById("closePreviewButton"),
  previewCopyButton: document.getElementById("previewCopyButton"),
  previewSourceLink: document.getElementById("previewSourceLink"),
  // Sync settings
  configSection: document.getElementById("configSection"),
  loggedInSection: document.getElementById("loggedInSection"),
  appIdInput: document.getElementById("appIdInput"),
  appSecretInput: document.getElementById("appSecretInput"),
  appTokenInput: document.getElementById("appTokenInput"),
  tableIdInput: document.getElementById("tableIdInput"),
  saveConfigButton: document.getElementById("saveConfigButton"),
  syncNowButton: document.getElementById("syncNowButton"),
  logoutButton: document.getElementById("logoutButton"),
  currentAppToken: document.getElementById("currentAppToken"),
  currentTableId: document.getElementById("currentTableId"),
  copyAppTokenButton: document.getElementById("copyAppTokenButton"),
  copyTableIdButton: document.getElementById("copyTableIdButton"),
  lastSyncTime: document.getElementById("lastSyncTime"),
  pendingChanges: document.getElementById("pendingChanges"),
  pendingCount: document.getElementById("pendingCount"),
  syncStatusLine: document.getElementById("syncStatusLine")
};

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getCategories() {
  const categories = new Set(state.categories);
  state.items.forEach((item) => categories.add(window.QuickPromptStore.normalizeCategory(item)));
  const ordered = CATEGORY_ORDER.filter((category) => categories.has(category));
  const extras = Array.from(categories).filter((category) => !CATEGORY_ORDER.includes(category));
  return ["\u5168\u90e8", ...ordered, ...extras];
}

function matchesQuery(item) {
  if (!state.query) {
    return true;
  }

  const haystack = [
    item.title,
    item.content,
    item.category,
    getPromptTypeLabel(item.promptType),
    item.shortcut,
    ...(item.tags || [])
  ].join(" ").toLowerCase();

  return haystack.includes(state.query.toLowerCase());
}

function getVisibleItems() {
  return state.items
    .filter((item) => state.category === "全部" || item.category === state.category)
    .filter(matchesQuery)
    .sort((a, b) => {
      if (a.favorite !== b.favorite) {
        return a.favorite ? -1 : 1;
      }
      return new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0);
    });
}

function renderCategories() {
  const categories = getCategories();
  elements.categoryTabs.innerHTML = categories.map((category) => `
    <button class="tab-button ${category === state.category ? "is-active" : ""}" data-category="${escapeHtml(category)}">
      ${escapeHtml(category)}
    </button>
  `).join("");

  elements.categoryMenu.innerHTML = categories
    .filter((category) => category !== "全部")
    .map((category) => `
      <button type="button" class="category-menu-item" role="option" data-category-option="${escapeHtml(category)}">
        ${escapeHtml(category)}
      </button>
    `)
    .join("");
}

function setEditorCategory(category) {
  const value = category || "提示词";
  elements.categoryInput.value = value;
  elements.categorySelectedLabel.textContent = value;
}

function showCategoryMenu() {
  elements.categoryMenu.hidden = false;
  elements.categoryMenuButton.setAttribute("aria-expanded", "true");
}

function hideCategoryMenu() {
  elements.categoryMenu.hidden = true;
  elements.categoryMenuButton.setAttribute("aria-expanded", "false");
}

function toggleCategoryMenu() {
  if (elements.categoryMenu.hidden) {
    showCategoryMenu();
  } else {
    hideCategoryMenu();
  }
}

function renderList() {
  const visibleItems = getVisibleItems();

  if (!visibleItems.length) {
    elements.promptList.innerHTML = `
      <div class="empty-state panel-empty">
        <strong>还没有匹配内容</strong>
        <span>新增一个提示词，或换个关键词搜索。</span>
      </div>
    `;
    return;
  }

  elements.promptList.innerHTML = visibleItems.map((item) => `
    <article class="prompt-card ${item.id === state.selectedId ? "is-selected" : ""}" data-id="${item.id}" title="点击复制提示词">
      ${renderPreviewThumb(item)}
      <div class="prompt-main">
        <div class="prompt-title-row">
          <h2>${escapeHtml(item.title)}</h2>
          ${item.favorite ? '<span class="favorite-mark" title="收藏">★</span>' : ""}
        </div>
        <p>${escapeHtml(item.content)}</p>
        <div class="meta-row">
          <span>${escapeHtml(item.category)}</span>
          <span>${escapeHtml(getPromptTypeLabel(item.promptType))}</span>
          ${item.shortcut ? `<code>${escapeHtml(item.shortcut)}${escapeHtml(getShortcutTrigger())}</code>` : ""}
          ${(item.tags || []).slice(0, 2).map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}
        </div>
      </div>
      <span class="card-copy-count" aria-hidden="true">${Number(item.usageCount) || 0}次</span>
      <button class="card-edit-button" data-edit-id="${item.id}" type="button" title="编辑" aria-label="编辑 ${escapeHtml(item.title)}">
        <svg class="button-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 20h9"></path>
          <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"></path>
        </svg>
      </button>
    </article>
  `).join("");
}

function getShortcutTrigger() {
  return state.settings.shortcutTrigger || "@";
}

function renderSettings() {
  const enabled = Boolean(state.settings.shortcutExpansionEnabled);
  elements.shortcutToggle.classList.toggle("is-on", enabled);
  elements.shortcutToggle.setAttribute("aria-checked", String(enabled));
  elements.shortcutToggle.querySelector(".switch-label").textContent = enabled ? "启用" : "关闭";

  const trigger = getShortcutTrigger();
  elements.triggerOptions.querySelectorAll("[data-trigger]").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.trigger === trigger);
  });
}

function renderPreviewThumb(item) {
  if (!item.previewImage || !item.previewImage.thumbnailUrl) {
    return "";
  }

  const alt = item.previewImage.alt || item.title;
  return `
    <button class="preview-thumb" type="button" data-preview-id="${item.id}" title="查看参考图" aria-label="查看 ${escapeHtml(item.title)} 参考图">
      <img src="${escapeHtml(item.previewImage.thumbnailUrl)}" alt="${escapeHtml(alt)}" loading="lazy">
    </button>
  `;
}

function getPromptTypeLabel(promptType) {
  if (promptType === "image") {
    return "\u751f\u56fe";
  }

  if (promptType === "video") {
    return "\u751f\u89c6\u9891";
  }

  return "\u6587\u672c";
}

function getSelectedPromptType() {
  const checked = elements.editorForm.querySelector('input[name="promptType"]:checked');
  return checked ? checked.value : "text";
}

function setSelectedPromptType(promptType) {
  const normalized = window.QuickPromptStore.normalizePromptType(promptType, {});
  elements.typeTextInput.checked = normalized === "text";
  elements.typeImageInput.checked = normalized === "image";
  elements.typeVideoInput.checked = normalized === "video";
  updateMediaFields();
}

function updateMediaFields() {
  elements.thumbnailUrlField.hidden = false;
  elements.thumbnailUrlField.classList.add("is-visible");
  elements.thumbnailUrlInput.disabled = false;
}

function setFavorite(value) {
  const isFavorite = Boolean(value);
  elements.favoriteToggle.classList.toggle("is-active", isFavorite);
  elements.favoriteToggle.setAttribute("aria-pressed", String(isFavorite));
  elements.favoriteToggle.setAttribute("aria-label", isFavorite ? "鍙栨秷鏀惰棌" : "鏀惰棌");
}

function isFavoriteSelected() {
  return elements.favoriteToggle.classList.contains("is-active");
}

function renderAll() {
  renderCategories();
  renderList();
  renderSettings();
}

function showSettings() {
  elements.mainView.hidden = true;
  elements.settingsPage.hidden = false;
}

function showMainView() {
  elements.settingsPage.hidden = true;
  elements.mainView.hidden = false;
}

function showEditor() {
  if (!elements.editorDialog.open) {
    elements.editorDialog.showModal();
  }
}

function hideEditor() {
  if (elements.editorDialog.open) {
    elements.editorDialog.close();
  }
}

function showImagePreview(id) {
  const item = state.items.find((candidate) => candidate.id === id);
  if (!item || !item.previewImage) {
    return;
  }

  state.previewId = id;
  elements.previewImage.src = item.previewImage.fullUrl || item.previewImage.thumbnailUrl;
  elements.previewImage.alt = item.previewImage.alt || item.title;
  elements.previewTitle.textContent = item.title;
  elements.previewMeta.textContent = [item.category, item.source?.sourceLabel].filter(Boolean).join(" 路 ");
  elements.previewPrompt.textContent = item.content;

  if (item.source?.url) {
    elements.previewSourceLink.href = item.source.url;
    elements.previewSourceLink.hidden = false;
  } else {
    elements.previewSourceLink.hidden = true;
    elements.previewSourceLink.removeAttribute("href");
  }

  elements.imagePreviewOverlay.hidden = false;
  elements.closePreviewButton.focus();
}

function hideImagePreview() {
  state.previewId = null;
  elements.imagePreviewOverlay.hidden = true;
  elements.previewImage.removeAttribute("src");
}

function setStatus(message) {
  elements.statusLine.textContent = message;
  if (message) {
    window.clearTimeout(setStatus.timer);
    setStatus.timer = window.setTimeout(() => {
      elements.statusLine.textContent = "";
    }, 2200);
  }
}

function setSyncStatus(message) {
  elements.syncStatusLine.textContent = message;
  if (message) {
    window.clearTimeout(setSyncStatus.timer);
    setSyncStatus.timer = window.setTimeout(() => {
      elements.syncStatusLine.textContent = "";
    }, 3000);
  }
}

function setSyncConfigFields(config) {
  const nextConfig = config || {};
  if (elements.appTokenInput) {
    elements.appTokenInput.value = nextConfig.appToken || "";
  }
  if (elements.tableIdInput) {
    elements.tableIdInput.value = nextConfig.tableId || "";
  }
  if (elements.currentAppToken) {
    elements.currentAppToken.value = nextConfig.appToken || "";
  }
  if (elements.currentTableId) {
    elements.currentTableId.value = nextConfig.tableId || "";
  }
}

// ???? UI
async function updateSyncUI() {
  if (!window.QuickPromptAuth) return;

  const configured = await window.QuickPromptAuth.isConfigured();
  const fullyConfigured = await window.QuickPromptAuth.isFullyConfigured();

  // 鏄剧ず/闅愯棌鍚勪釜鍖哄煙
  elements.configSection.hidden = fullyConfigured;
  elements.loggedInSection.hidden = !fullyConfigured;

  if (!fullyConfigured) {
    // 鏄剧ず閰嶇疆琛ㄥ崟
    const config = await window.QuickPromptAuth.getConfig();
    elements.appIdInput.value = config.appId || "";
    elements.appSecretInput.value = config.appSecret || "";
    setSyncConfigFields(config);
    if (configured) {
      elements.pendingChanges.hidden = true;
      elements.lastSyncTime.textContent = "\u4ece\u672a";
    }
    return;
  }

  if (fullyConfigured) {
    const config = await window.QuickPromptAuth.getConfig();
    setSyncConfigFields(config);
    if (window.QuickPromptSync) {
      const status = await window.QuickPromptSync.getSyncStatus();
      elements.lastSyncTime.textContent = status.lastSyncTime
        ? new Date(status.lastSyncTime).toLocaleString("zh-CN")
        : "\u4ece\u672a";

      if (status.pendingChanges > 0) {
        elements.pendingChanges.hidden = false;
        elements.pendingCount.textContent = status.pendingChanges;
      } else {
        elements.pendingChanges.hidden = true;
      }

      if (status.lastError) {
        elements.syncStatusLine.textContent = status.lastError;
      }
    }
  }
}

// 淇濆瓨椋炰功閰嶇疆骞惰嚜鍔ㄥ垵濮嬪寲 + 棣栨鍚屾
async function saveFeishuConfig() {
  const appId = elements.appIdInput.value.trim();
  const appSecret = elements.appSecretInput.value.trim();
  const appToken = elements.appTokenInput ? elements.appTokenInput.value.trim() : "";
  const tableId = elements.tableIdInput ? elements.tableIdInput.value.trim() : "";

  if (!appId || !appSecret) {
    setSyncStatus("\u8bf7\u586b\u5199 App ID \u548c App Secret");
    return;
  }

  if ((appToken && !tableId) || (!appToken && tableId)) {
    setSyncStatus("App Token \u548c Table ID \u9700\u8981\u4e00\u8d77\u586b\u5199");
    return;
  }

  try {
    const oldConfig = await window.QuickPromptAuth.getConfig();
    const credentialsChanged = oldConfig.appId !== appId || oldConfig.appSecret !== appSecret;
    await window.QuickPromptAuth.saveConfig({
      appId,
      appSecret,
      appToken: appToken || (credentialsChanged ? "" : (oldConfig.appToken || "")),
      tableId: tableId || (credentialsChanged ? "" : (oldConfig.tableId || ""))
    });
    window.QuickPromptAuth.invalidateToken();

    setSyncStatus("\u914d\u7f6e\u5df2\u4fdd\u5b58\uff0c\u6b63\u5728\u521d\u59cb\u5316\u4e91\u7a7a\u95f4...");
    await window.QuickPromptSync.initialize();

    setSyncStatus("\u6b63\u5728\u540c\u6b65\u6570\u636e...");
    await window.QuickPromptSync.fullSync();

    state.items = await window.QuickPromptStore.getItems();
    renderAll();
    window.QuickPromptSync.startAutoSync();

    setSyncStatus("\u914d\u7f6e\u6210\u529f\uff0c\u5df2\u5f00\u59cb\u4e91\u540c\u6b65");
    showToast("\u4e91\u540c\u6b65\u5df2\u542f\u7528");
    await updateSyncUI();
  } catch (error) {
    const needsExistingIds = !appToken && !tableId;
    const hint = needsExistingIds
      ? " \u5982\u679c\u8fd9\u662f\u7b2c\u4e8c\u4e2a\u6d4f\u89c8\u5668\uff0c\u8bf7\u4ece\u7b2c\u4e00\u4e2a\u6d4f\u89c8\u5668\u590d\u5236 App Token / Table ID\uff1b\u6216\u5728\u98de\u4e66\u4e2d\u4e3a\u5e94\u7528\u5f00\u901a base:app:create \u6743\u9650\u3002"
      : "";
    if (window.QuickPromptSync && window.QuickPromptSync.saveLastSyncError) {
      await window.QuickPromptSync.saveLastSyncError(`\u914d\u7f6e\u5931\u8d25\uff1a${error.message}${hint}`);
    }
    setSyncStatus(`\u914d\u7f6e\u5931\u8d25\uff1a${error.message}${hint}`);
    showToast("\u914d\u7f6e\u5931\u8d25");
  }
}

async function handleFeishuLogout() {
  try {
    window.QuickPromptSync.stopAutoSync();
    await window.QuickPromptAuth.logout();
    setSyncStatus("\u5df2\u89e3\u9664\u4e91\u540c\u6b65");
    showToast("\u5df2\u89e3\u9664\u4e91\u540c\u6b65");
    await updateSyncUI();
  } catch (error) {
    setSyncStatus(`\u64cd\u4f5c\u5931\u8d25\uff1a${error.message}`);
  }
}

// 绔嬪嵆鍚屾
async function handleSyncNow() {
  try {
    setSyncStatus("\u6b63\u5728\u540c\u6b65...");
    await window.QuickPromptSync.fullSync();

    // 鎴愬姛鍒欐竻闄や笂娆￠敊璇瘖鏂?    await chrome.storage.local.remove("promptPluginLastSyncError");

    // 鍒锋柊鏁版嵁
    state.items = await window.QuickPromptStore.getItems();
    renderAll();

    let syncDetail = "\u540c\u6b65\u5b8c\u6210";
    try {
      const r = await chrome.storage.local.get("promptPluginSyncDiag");
      const d = r.promptPluginSyncDiag;
      if (d && (d.deleteCount > 0 || d.updateCount > 0 || d.createCount > 0)) {
        syncDetail = `\u540c\u6b65\u5b8c\u6210 | \u66f4\u65b0:${d.updateCount} \u521b\u5efa:${d.createCount} \u5220\u9664:${d.deleteCount}`;
      }
    } catch (e) {}
    setSyncStatus(syncDetail);
    showToast("\u540c\u6b65\u5b8c\u6210");
    await updateSyncUI();
  } catch (error) {
    // 璇诲彇璇婃柇淇℃伅锛屾樉绀哄瓧娈靛姣斿拰鍒嗙被鏁伴噺
    let detail = error.message;
    try {
      const r = await chrome.storage.local.get(["promptPluginLastSyncError", "promptPluginSyncDiag"]);
      const diagErr = r.promptPluginLastSyncError;
      const diagSync = r.promptPluginSyncDiag;
      if (diagErr) {
        const batchKey = diagErr.updateBatch ? "鏇存柊" : "鍒涘缓";
        const batch = diagErr.updateBatch || diagErr.createBatch || [];
        const sentFields = batch[0] ? Object.keys(batch[0].fields || {}) : [];
        detail = `${error.message} | 杩滅▼瀛楁:[${(diagErr.remoteFieldNames||[]).join(",")}] | 璇曞浘${batchKey}瀛楁:[${sentFields.join(",")}]`;
      } else if (diagSync) {
        detail = `${error.message} | dirty:${diagSync.dirtyCount} 鏇存柊:${diagSync.updateCount} 鍒涘缓:${diagSync.createCount} 鍒犻櫎:${diagSync.deleteCount} 杩滅▼:${diagSync.remoteRecordCount}`;
      }
    } catch (e) {}
    setSyncStatus(detail);
    showToast("\u540c\u6b65\u5931\u8d25");
  }
}

function showToast(message) {
  elements.toast.textContent = message;
  elements.toast.classList.add("is-visible");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => {
    elements.toast.classList.remove("is-visible");
  }, 1600);
}

async function copySyncValue(value, label) {
  if (!value) {
    setSyncStatus(`${label} \u4e3a\u7a7a`);
    return;
  }

  try {
    await navigator.clipboard.writeText(value);
    showToast(`\u5df2\u590d\u5236 ${label}`);
  } catch (error) {
    setSyncStatus(`\u590d\u5236 ${label} \u5931\u8d25\uff1a${error.message}`);
  }
}

function markCopiedButton(button) {
  if (!button) {
    return;
  }

  const previousText = button.textContent;
  button.textContent = "\u5df2\u590d\u5236";
  button.classList.add("is-copied");
  window.clearTimeout(button.copyTimer);
  button.copyTimer = window.setTimeout(() => {
    button.textContent = previousText || "\u590d\u5236";
    button.classList.remove("is-copied");
  }, 1400);
}

function markCardCopied(card) {
  if (!card) {
    return;
  }

  card.classList.add("is-copied");
  window.clearTimeout(card.copyTimer);
  card.copyTimer = window.setTimeout(() => {
    card.classList.remove("is-copied");
  }, 650);
}

function resetForm() {
  state.selectedId = null;
  elements.editorTitle.textContent = "新增内容";
  elements.itemId.value = "";
  elements.titleInput.value = "";
  setEditorCategory("提示词");
  setSelectedPromptType("text");
  elements.shortcutInput.value = "";
  elements.tagsInput.value = "";
  elements.contentInput.value = "";
  elements.thumbnailUrlInput.value = "";
  setFavorite(false);
  elements.deleteButton.disabled = true;
  showEditor();
  renderList();
  elements.titleInput.focus();
}

function selectItem(id) {
  const item = state.items.find((candidate) => candidate.id === id);
  if (!item) {
    return;
  }

  state.selectedId = id;
  elements.editorTitle.textContent = "编辑内容";
  elements.itemId.value = item.id;
  elements.titleInput.value = item.title;
  setEditorCategory(item.category);
  setSelectedPromptType(item.promptType);
  elements.shortcutInput.value = item.shortcut || "";
  elements.tagsInput.value = (item.tags || []).join(", ");
  elements.contentInput.value = item.content;
  elements.thumbnailUrlInput.value = item.previewImage?.thumbnailUrl || item.previewImage?.fullUrl || "";
  setFavorite(item.favorite);
  elements.deleteButton.disabled = false;
  showEditor();
  renderList();
}

function getFormItem() {
  const existingItem = state.items.find((item) => item.id === elements.itemId.value);
  const promptType = getSelectedPromptType();
  const thumbnailUrl = elements.thumbnailUrlInput.value.trim();
  return window.QuickPromptStore.normalizeItem({
    id: elements.itemId.value || undefined,
    title: elements.titleInput.value,
    category: elements.categoryInput.value || "提示词",
    promptType,
    shortcut: elements.shortcutInput.value,
    tags: elements.tagsInput.value,
    content: elements.contentInput.value,
    favorite: isFavoriteSelected(),
    createdAt: existingItem?.createdAt,
    previewImage: thumbnailUrl
      ? {
          thumbnailUrl,
          fullUrl: thumbnailUrl,
          alt: elements.titleInput.value
        }
      : undefined,
    source: existingItem?.source
  });
}

function validateItem(item) {
  if (!item.title) {
    elements.titleInput.focus();
    setStatus("\u8bf7\u586b\u5199\u6807\u9898\u3002");
    return false;
  }

  if (!item.content) {
    elements.contentInput.focus();
    setStatus("\u8bf7\u586b\u5199\u5185\u5bb9\u3002");
    return false;
  }

  if (item.shortcut) {
    const duplicate = state.items.find((candidate) => {
      return candidate.id !== item.id && candidate.shortcut === item.shortcut;
    });

    if (duplicate) {
      elements.shortcutInput.focus();
      setStatus(`\u7b80\u5199\u5df2\u88ab\u300c${duplicate.title}\u300d\u4f7f\u7528\u3002`);
      return false;
    }
  }

  return true;
}

async function saveCurrentItem(event) {
  event.preventDefault();
  const item = getFormItem();
  if (!validateItem(item)) {
    return;
  }

  const beforeIds = new Set(state.items.map((candidate) => candidate.id));
  state.items = await window.QuickPromptStore.upsertItem(item);
  const savedItem = state.items.find((candidate) => candidate.id === item.id)
    || state.items.find((candidate) => !beforeIds.has(candidate.id))
    || state.items[0];
  state.selectedId = savedItem ? savedItem.id : null;
  renderAll();
  setStatus("\u5df2\u4fdd\u5b58\u3002");
  hideEditor();
  showToast("\u5df2\u4fdd\u5b58");
}

async function deleteCurrentItem() {
  if (!state.selectedId) {
    return;
  }

  const item = state.items.find((candidate) => candidate.id === state.selectedId);
  if (!item || !window.confirm(`\u5220\u9664\u300c${item.title}\u300d\uff1f`)) {
    return;
  }

  await window.QuickPromptStore.deleteItem(item.id);
  state.items = await window.QuickPromptStore.getItems();
  state.selectedId = null;
  renderAll();
  setStatus("\u5df2\u5220\u9664\u3002");
  hideEditor();
  showToast("\u5df2\u5220\u9664");
}

async function copyCurrentItem() {
  const item = elements.itemId.value
    ? state.items.find((candidate) => candidate.id === elements.itemId.value)
    : getFormItem();

  if (!item || !item.content) {
    setStatus("\u6ca1\u6709\u53ef\u590d\u5236\u7684\u5185\u5bb9\u3002");
    return;
  }

  try {
    await navigator.clipboard.writeText(item.content);
    if (item.id) {
      await window.QuickPromptStore.recordUsage(item.id);
      state.items = await window.QuickPromptStore.getItems();
      renderAll();
    }
    setStatus("\u5df2\u590d\u5236\u3002");
    showToast("\u5df2\u590d\u5236");
  } catch (error) {
    setStatus("\u590d\u5236\u5931\u8d25\u3002");
    showToast("\u590d\u5236\u5931\u8d25");
  }
}

async function copyItemById(id, button) {
  const item = state.items.find((candidate) => candidate.id === id);
  if (!item) {
    return;
  }

  try {
    await navigator.clipboard.writeText(item.content);
    markCopiedButton(button);
    markCardCopied(button ? button.closest(".prompt-card") : elements.promptList.querySelector(`[data-id="${CSS.escape(id)}"]`));
    await window.QuickPromptStore.recordUsage(item.id);
    state.items = await window.QuickPromptStore.getItems();
    renderAll();
    markCardCopied(elements.promptList.querySelector(`[data-id="${CSS.escape(id)}"]`));
    setStatus("\u5df2\u590d\u5236\u3002");
    showToast(`\u5df2\u590d\u5236\uff1a${item.title}`);
  } catch (error) {
    setStatus("\u590d\u5236\u5931\u8d25\u3002");
    showToast("\u590d\u5236\u5931\u8d25");
  }
}

function exportData() {
  const payload = {
    app: "prompt-sync-assistant",
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: state.settings,
    items: state.items
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `prompt-sync-${new Date().toISOString().slice(0, 10)}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function importData(file) {
  if (!file) {
    return;
  }

  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const incomingItems = Array.isArray(parsed) ? parsed : parsed.items;

    if (!Array.isArray(incomingItems)) {
      throw new Error("JSON \u4e2d\u6ca1\u6709 items \u6570\u7ec4\u3002");
    }

    const existingById = new Map(state.items.map((item) => [item.id, item]));
    incomingItems.map(window.QuickPromptStore.normalizeItem).forEach((item) => {
      existingById.set(item.id, item);
    });

    await window.QuickPromptStore.replaceItems(Array.from(existingById.values()), { markDirty: true });
    if (parsed && parsed.settings && typeof parsed.settings === "object") {
      state.settings = await window.QuickPromptStore.saveSettings(Object.assign({}, state.settings, parsed.settings));
    }
    state.items = await window.QuickPromptStore.getItems();
    renderAll();
    setStatus("\u5bfc\u5165\u5b8c\u6210\u3002");
    showToast("\u5bfc\u5165\u5b8c\u6210");
  } catch (error) {
    setStatus(`\u5bfc\u5165\u5931\u8d25\uff1a${error.message}`);
    showToast("\u5bfc\u5165\u5931\u8d25");
  } finally {
    elements.importInput.value = "";
  }
}

async function resetSeedData() {
  const confirmed = window.confirm("\u91cd\u7f6e\u5185\u7f6e\u63d0\u793a\u8bcd\u4f1a\u7528\u5f53\u524d\u7248\u672c\u7684\u5185\u7f6e\u6570\u636e\u8986\u76d6\u63d0\u793a\u8bcd\u5e93\u3002\u4f60\u81ea\u5df1\u65b0\u589e\u6216\u4fee\u6539\u7684\u63d0\u793a\u8bcd\u53ef\u80fd\u4f1a\u4e22\u5931\u3002\u786e\u5b9a\u7ee7\u7eed\u5417\uff1f");
  if (!confirmed) {
    return;
  }

  state.items = await window.QuickPromptStore.resetSeedData();
  state.selectedId = null;
  state.category = "全部";
  renderAll();
  setStatus("\u5df2\u91cd\u7f6e\u5185\u7f6e\u63d0\u793a\u8bcd\u3002");
  showToast("\u5df2\u91cd\u7f6e\u5185\u7f6e\u63d0\u793a\u8bcd");
}

async function loadCategories() {
  try {
    const response = await fetch("categories.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const payload = await response.json();
    state.categories = Array.isArray(payload.categories)
      ? payload.categories.map((category) => String(category).trim()).filter(Boolean)
      : [];
  } catch (error) {
    state.categories = [];
  }
}

async function init() {
  await loadCategories();
  await window.QuickPromptStore.ensureSeedData();
  state.items = await window.QuickPromptStore.getItems();
  state.settings = await window.QuickPromptStore.getSettings();
  renderAll();
  hideEditor();

  // 鍒濆鍖栧悓姝?UI
  await updateSyncUI();

  // If sync is configured, initialize once and pull remote data.
  if (window.QuickPromptAuth && window.QuickPromptSync) {
    const configured = await window.QuickPromptAuth.isConfigured();
    if (configured) {
      try {
        await window.QuickPromptSync.initialize();
        await window.QuickPromptSync.fullSync();
        state.items = await window.QuickPromptStore.getItems();
        renderAll();
        await updateSyncUI();
      } catch (error) {
        // 鍒濆鍖?鍚屾澶辫触涓嶉樆濉炰娇鐢紝閿欒鐘舵€佸湪 UI 鏄剧ず
        setSyncStatus(`\u540c\u6b65\u5f02\u5e38\uff1a${error.message}`);
      }
      window.QuickPromptSync.startAutoSync();
    }
  }
}

elements.searchInput.addEventListener("input", () => {
  state.query = elements.searchInput.value.trim();
  renderList();
});

elements.categoryTabs.addEventListener("click", (event) => {
  const button = event.target.closest("[data-category]");
  if (!button) {
    return;
  }
  state.category = button.dataset.category;
  renderAll();
});

elements.promptList.addEventListener("click", (event) => {
  const previewButton = event.target.closest("[data-preview-id]");
  if (previewButton) {
    event.stopPropagation();
    showImagePreview(previewButton.dataset.previewId);
    return;
  }

  const editButton = event.target.closest("[data-edit-id]");
  if (editButton) {
    event.stopPropagation();
    selectItem(editButton.dataset.editId);
    return;
  }

  const card = event.target.closest("[data-id]");
  if (card) {
    copyItemById(card.dataset.id);
  }
});

elements.openSettingsButton.addEventListener("click", showSettings);
elements.backToMainButton.addEventListener("click", showMainView);
elements.editorForm.addEventListener("submit", saveCurrentItem);
elements.deleteButton.addEventListener("click", deleteCurrentItem);
elements.cancelButton.addEventListener("click", hideEditor);
elements.copyButton.addEventListener("click", copyCurrentItem);
elements.newItemButton.addEventListener("click", resetForm);
elements.typeTextInput.addEventListener("change", updateMediaFields);
elements.typeImageInput.addEventListener("change", updateMediaFields);
elements.typeVideoInput.addEventListener("change", updateMediaFields);
elements.favoriteToggle.addEventListener("click", () => {
  setFavorite(!isFavoriteSelected());
});
elements.categoryMenuButton.addEventListener("click", toggleCategoryMenu);
elements.categoryMenu.addEventListener("click", (event) => {
  const option = event.target.closest("[data-category-option]");
  if (!option) {
    return;
  }

  setEditorCategory(option.dataset.categoryOption);
  hideCategoryMenu();
  elements.categoryMenuButton.focus();
});
elements.exportButton.addEventListener("click", exportData);
elements.importInput.addEventListener("change", () => importData(elements.importInput.files[0]));
elements.resetSeedsButton.addEventListener("click", resetSeedData);
elements.closePreviewButton.addEventListener("click", hideImagePreview);
elements.previewCopyButton.addEventListener("click", () => {
  if (state.previewId) {
    copyItemById(state.previewId, elements.previewCopyButton);
  }
});
elements.imagePreviewOverlay.addEventListener("click", (event) => {
  if (event.target === elements.imagePreviewOverlay) {
    hideImagePreview();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !elements.imagePreviewOverlay.hidden) {
    hideImagePreview();
    return;
  }

  if (event.key === "Escape" && !elements.categoryMenu.hidden) {
    hideCategoryMenu();
  }
});

document.addEventListener("click", (event) => {
  if (!elements.categoryMenu.hidden && !event.target.closest(".category-combobox")) {
    hideCategoryMenu();
  }
});

elements.shortcutToggle.addEventListener("click", async () => {
  state.settings.shortcutExpansionEnabled = !state.settings.shortcutExpansionEnabled;
  state.settings = await window.QuickPromptStore.saveSettings(state.settings);
  renderSettings();
  setStatus(state.settings.shortcutExpansionEnabled ? "\u5df2\u542f\u7528\u7b80\u5199\u66ff\u6362\u3002" : "\u5df2\u5173\u95ed\u7b80\u5199\u66ff\u6362\u3002");
  showToast(state.settings.shortcutExpansionEnabled ? "\u5df2\u542f\u7528\u7b80\u5199\u66ff\u6362" : "\u5df2\u5173\u95ed\u7b80\u5199\u66ff\u6362");
});

// Sync actions
elements.saveConfigButton.addEventListener("click", saveFeishuConfig);
elements.logoutButton.addEventListener("click", handleFeishuLogout);
elements.syncNowButton.addEventListener("click", handleSyncNow);
if (elements.copyAppTokenButton) {
  elements.copyAppTokenButton.addEventListener("click", () => {
    copySyncValue(elements.currentAppToken.value.trim(), "App Token");
  });
}
if (elements.copyTableIdButton) {
  elements.copyTableIdButton.addEventListener("click", () => {
    copySyncValue(elements.currentTableId.value.trim(), "Table ID");
  });
}

elements.triggerOptions.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-trigger]");
  if (!button) {
    return;
  }

  state.settings.shortcutTrigger = button.dataset.trigger;
  state.settings = await window.QuickPromptStore.saveSettings(state.settings);
  renderAll();
  setStatus(`绠€鍐欒Е鍙戠宸叉敼涓?${state.settings.shortcutTrigger}`);
  showToast(`瑙﹀彂绗︼細${state.settings.shortcutTrigger}`);
});

init();
