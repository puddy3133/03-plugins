(function (root) {
  const SYNC_META_KEY = "promptPluginMeta";
  const DIRTY_KEY = "promptPluginDirtyItems";
  const LAST_SYNC_ERROR_KEY = "promptPluginLastSyncUiError";
  const SYNC_INTERVAL = 30000;

  let autoSyncTimer = null;
  let isSyncing = false;

  function isAccessTokenError(error) {
    const message = String(error && error.message || "");
    return /Invalid access token for authorization/i.test(message)
      || /access token/i.test(message) && /Please make a request with token attached/i.test(message);
  }

  function isFieldNameNotFoundError(error) {
    return /FieldNameNotFound/i.test(String(error && error.message || ""));
  }

  function sanitizeFields(fields, remoteFieldNames) {
    if (!Array.isArray(remoteFieldNames) || !remoteFieldNames.length) {
      return fields;
    }

    const allowed = new Set(remoteFieldNames);
    return Object.fromEntries(
      Object.entries(fields).filter(([key]) => allowed.has(key))
    );
  }

  async function getSyncMeta() {
    const result = await chrome.storage.local.get(SYNC_META_KEY);
    return result[SYNC_META_KEY] || { lastSyncTime: null, lastSyncVersion: 0 };
  }

  async function saveSyncMeta(meta) {
    await chrome.storage.local.set({ [SYNC_META_KEY]: meta });
  }

  async function getDirtyItems() {
    const result = await chrome.storage.local.get(DIRTY_KEY);
    return result[DIRTY_KEY] || [];
  }

  async function saveDirtyItems(items) {
    await chrome.storage.local.set({ [DIRTY_KEY]: items });
  }

  async function getLastSyncError() {
    const result = await chrome.storage.local.get(LAST_SYNC_ERROR_KEY);
    return result[LAST_SYNC_ERROR_KEY] || "";
  }

  async function saveLastSyncError(message) {
    await chrome.storage.local.set({ [LAST_SYNC_ERROR_KEY]: String(message || "") });
  }

  async function markDirty(itemId) {
    const dirtyItems = await getDirtyItems();
    if (!dirtyItems.includes(itemId)) {
      dirtyItems.push(itemId);
      await saveDirtyItems(dirtyItems);
    }
  }

  async function clearDirtyItems(ids) {
    if (!ids.length) return;
    const removeSet = new Set(ids);
    const dirtyItems = await getDirtyItems();
    const next = dirtyItems.filter((id) => !removeSet.has(id));
    await saveDirtyItems(next);
  }

  async function isReady() {
    if (!root.QuickPromptAuth) return false;
    return root.QuickPromptAuth.isFullyConfigured();
  }

  async function syncFromRemote() {
    if (!await isReady()) return;

    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const token = await root.QuickPromptAuth.getValidToken();
        const config = await root.QuickPromptAuth.getConfig();
        const deletedIds = new Set(await root.QuickPromptStore.getDeletedIds());
        const dirtySet = new Set(await getDirtyItems());

        let allRemoteItems = [];
        let pageToken = null;
        let hasMore = true;

        while (hasMore) {
          const result = await root.FeishuAPI.listRecords(
            token,
            config.appToken,
            config.tableId,
            100,
            pageToken
          );

          const items = result.items.map((record) => {
            const item = root.FeishuAPI.fieldsToItem(record.fields);
            item._remoteId = record.record_id;
            return item;
          });

          allRemoteItems = allRemoteItems.concat(items);
          hasMore = result.hasMore;
          pageToken = result.pageToken;
        }

        const localItems = await root.QuickPromptStore.getItems();
        const localById = new Map(localItems.map((item) => [item.id, item]));
        const remoteById = new Map(allRemoteItems.map((item) => [item.id, item]));
        const mergedItems = [];
        const allIds = new Set([...localById.keys(), ...remoteById.keys()]);

        for (const id of allIds) {
          const local = localById.get(id);
          const remote = remoteById.get(id);

          if (!local && remote) {
            if (deletedIds.has(id)) {
              await markDirty(id);
            } else {
              mergedItems.push(remote);
            }
            continue;
          }

          if (local && !remote) {
            if (dirtySet.has(id)) {
              mergedItems.push(local);
              await markDirty(id);
            }
            continue;
          }

          if (local && remote) {
            const localTime = new Date(local.updatedAt || 0).getTime();
            const remoteTime = new Date(remote.updatedAt || 0).getTime();

            if (remoteTime > localTime) {
              mergedItems.push(remote);
            } else {
              mergedItems.push(local);
              if (localTime > remoteTime) {
                await markDirty(id);
              }
            }
          }
        }

        await root.QuickPromptStore.saveItems(mergedItems);

        const meta = await getSyncMeta();
        meta.lastSyncTime = new Date().toISOString();
        await saveSyncMeta(meta);
        await saveLastSyncError("");

        return mergedItems;
      } catch (error) {
        if (attempt === 0 && isAccessTokenError(error)) {
          root.QuickPromptAuth.invalidateToken();
          continue;
        }
        throw error;
      }
    }
  }

  async function syncToRemote() {
    if (!await isReady()) return;
    if (isSyncing) return;

    isSyncing = true;

    try {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const dirtyItemIds = await getDirtyItems();
          if (!dirtyItemIds.length) {
            return;
          }

          const processedDirtyIds = [...dirtyItemIds];
          const token = await root.QuickPromptAuth.getValidToken();
          const config = await root.QuickPromptAuth.getConfig();
          const localItems = await root.QuickPromptStore.getItems();
          const deletedIds = new Set(await root.QuickPromptStore.getDeletedIds());

          let remoteFieldNames = [];
          try {
            const remoteFields = await root.FeishuAPI.listFields(token, config.appToken, config.tableId);
            remoteFieldNames = remoteFields.map((field) => field.field_name);
          } catch (error) {
            // Diagnostics only.
          }

          let remoteRecords = [];
          let pageToken = null;
          let hasMore = true;

          while (hasMore) {
            const result = await root.FeishuAPI.listRecords(
              token,
              config.appToken,
              config.tableId,
              100,
              pageToken
            );
            remoteRecords = remoteRecords.concat(result.items);
            hasMore = result.hasMore;
            pageToken = result.pageToken;
          }

          const remoteByRecordId = new Map();
          for (const record of remoteRecords) {
            if (record.fields.record_id) {
              remoteByRecordId.set(record.fields.record_id, record);
            }
          }

          const toUpdate = [];
          const toCreate = [];
          const toDelete = [];

          for (const itemId of dirtyItemIds) {
            const item = localItems.find((candidate) => candidate.id === itemId);
            const remoteRecord = remoteByRecordId.get(itemId);

            if (!item) {
              if (remoteRecord) {
                toDelete.push({ recordId: remoteRecord.record_id, bizId: itemId });
              }
              continue;
            }

            if (remoteRecord) {
              if (deletedIds.has(itemId)) {
                toDelete.push({ recordId: remoteRecord.record_id, bizId: itemId });
                continue;
              }

              toUpdate.push({
                record_id: remoteRecord.record_id,
                fields: sanitizeFields(
                  root.FeishuAPI.itemToUpdateFields(item),
                  remoteFieldNames
                )
              });
            } else {
              toCreate.push({
                fields: sanitizeFields(
                  root.FeishuAPI.itemToFields(item),
                  remoteFieldNames
                )
              });
            }
          }

          const diagInfo = {
            dirtyCount: dirtyItemIds.length,
            updateCount: toUpdate.length,
            createCount: toCreate.length,
            deleteCount: toDelete.length,
            remoteRecordCount: remoteRecords.length,
            time: new Date().toISOString()
          };
          await chrome.storage.local.set({ promptPluginSyncDiag: diagInfo });

          const CREATE_BATCH_SIZE = 500;
          for (let i = 0; i < toCreate.length; i += CREATE_BATCH_SIZE) {
            const batch = toCreate.slice(i, i + CREATE_BATCH_SIZE);
            if (!batch.length) continue;
            try {
              await root.FeishuAPI.batchCreateRecords(token, config.appToken, config.tableId, batch);
            } catch (error) {
              await chrome.storage.local.set({
                promptPluginLastSyncError: {
                  error: error.message,
                  remoteFieldNames,
                  createBatch: batch,
                  time: new Date().toISOString()
                }
              });
              throw error;
            }
          }

          const UPDATE_BATCH_SIZE = 500;
          for (let i = 0; i < toUpdate.length; i += UPDATE_BATCH_SIZE) {
            const batch = toUpdate.slice(i, i + UPDATE_BATCH_SIZE);
            if (!batch.length) continue;
            try {
              await root.FeishuAPI.batchUpdateRecords(token, config.appToken, config.tableId, batch);
            } catch (error) {
              await chrome.storage.local.set({
                promptPluginLastSyncError: {
                  error: error.message,
                  remoteFieldNames,
                  updateBatch: batch,
                  time: new Date().toISOString()
                }
              });
              throw error;
            }
          }

          const DELETE_BATCH_SIZE = 500;
          for (let i = 0; i < toDelete.length; i += DELETE_BATCH_SIZE) {
            const batch = toDelete.slice(i, i + DELETE_BATCH_SIZE);
            const recordIds = batch.map((item) => item.recordId);
            const bizIds = batch.map((item) => item.bizId);
            if (!recordIds.length) continue;

            await root.FeishuAPI.batchDeleteRecords(token, config.appToken, config.tableId, recordIds);
            if (bizIds.length) {
              await root.QuickPromptStore.removeDeletedIds(bizIds);
            }
          }

          await clearDirtyItems(processedDirtyIds);

          const meta = await getSyncMeta();
          meta.lastSyncTime = new Date().toISOString();
          await saveSyncMeta(meta);
          await saveLastSyncError("");
          return;
        } catch (error) {
          if (attempt === 0 && isAccessTokenError(error)) {
            root.QuickPromptAuth.invalidateToken();
            continue;
          }
          if (attempt === 0 && isFieldNameNotFoundError(error) && root.QuickPromptAuth.ensureTableFields) {
            const token = await root.QuickPromptAuth.getValidToken();
            const config = await root.QuickPromptAuth.getConfig();
            await root.QuickPromptAuth.ensureTableFields(token, config.appToken, config.tableId);
            continue;
          }
          throw error;
        }
      }
    } finally {
      isSyncing = false;
    }
  }

  async function fullSync() {
    if (!await isReady()) {
      throw new Error("?????????");
    }

    try {
      await syncFromRemote();
    } catch (error) {
      throw new Error(`?????????${error.message}`);
    }

    try {
      await syncToRemote();
    } catch (error) {
      throw new Error(`?????????${error.message}`);
    }
  }

  function startAutoSync() {
    stopAutoSync();
    autoSyncTimer = setInterval(async () => {
      try {
        if (await isReady()) {
          await fullSync();
        }
      } catch (error) {
        saveLastSyncError(error.message).catch(() => {});
        console.error("自动同步失败:", error);
      }
    }, SYNC_INTERVAL);
  }

  function stopAutoSync() {
    if (autoSyncTimer) {
      clearInterval(autoSyncTimer);
      autoSyncTimer = null;
    }
  }

  async function getSyncStatus() {
    const meta = await getSyncMeta();
    const dirtyItems = await getDirtyItems();
    const ready = await isReady();
    const lastError = await getLastSyncError();

    return {
      isReady: ready,
      isSyncing,
      lastSyncTime: meta.lastSyncTime,
      pendingChanges: dirtyItems.length,
      lastError
    };
  }

  async function initialize() {
    if (!root.QuickPromptAuth) {
      throw new Error("???????");
    }

    const hasCredentials = await root.QuickPromptAuth.isConfigured();
    if (!hasCredentials) {
      throw new Error("???? App ID ? App Secret");
    }

    await root.QuickPromptAuth.setupBitable();
    return true;
  }

  root.QuickPromptSync = {
    getSyncMeta,
    saveSyncMeta,
    getDirtyItems,
    saveDirtyItems,
    getLastSyncError,
    saveLastSyncError,
    markDirty,
    clearDirtyItems,
    isReady,
    syncFromRemote,
    syncToRemote,
    fullSync,
    startAutoSync,
    stopAutoSync,
    getSyncStatus,
    initialize
  };
})(globalThis);
