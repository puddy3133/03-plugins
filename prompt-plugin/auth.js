(function (root) {
  const CONFIG_STORAGE_KEY = "promptPluginConfig";

  const defaultConfig = {
    appId: "",
    appSecret: "",
    appToken: "",
    tableId: ""
  };

  async function getConfig() {
    const result = await chrome.storage.local.get(CONFIG_STORAGE_KEY);
    return Object.assign({}, defaultConfig, result[CONFIG_STORAGE_KEY] || {});
  }

  async function saveConfig(config) {
    await chrome.storage.local.set({ [CONFIG_STORAGE_KEY]: config });
  }

  function invalidateToken() {
    // Tenant token is now fetched on demand for every sync request.
  }

  async function isConfigured() {
    const config = await getConfig();
    return Boolean(config.appId && config.appSecret);
  }

  const isAppConfigured = isConfigured;

  async function isLoggedIn() {
    return isFullyConfigured();
  }

  async function getUser() {
    return null;
  }

  async function getValidToken() {
    const config = await getConfig();
    if (!config.appId || !config.appSecret) {
      throw new Error("???????? App ID ? App Secret");
    }

    return root.FeishuAPI.getTenantAccessToken(config.appId, config.appSecret);
  }

  async function logout() {
    const config = await getConfig();
    config.appId = "";
    config.appSecret = "";
    config.appToken = "";
    config.tableId = "";
    await saveConfig(config);
    invalidateToken();
  }

  async function setupBitable() {
    const config = await getConfig();
    if (!config.appId || !config.appSecret) {
      throw new Error("???????? App ID ? App Secret");
    }

    const token = await getValidToken();

    if (!config.appToken) {
      const bitable = await root.FeishuAPI.createBitable(token, "???????");
      config.appToken = bitable.app_token;
      config.tableId = "";
    }

    if (!config.tableId) {
      const fields = root.FeishuAPI.getTableFields();
      const tableResult = await root.FeishuAPI.createTable(token, config.appToken, "???", fields);
      config.tableId = tableResult.table_id;
    } else {
      await ensureTableFields(token, config.appToken, config.tableId);
    }

    await saveConfig(config);
    return config;
  }

  async function ensureTableFields(token, appToken, tableId) {
    const remoteFields = await root.FeishuAPI.listFields(token, appToken, tableId);
    const remoteFieldNames = new Set(remoteFields.map((field) => field.field_name));
    const requiredFields = root.FeishuAPI.getTableFields();

    for (const field of requiredFields) {
      if (!remoteFieldNames.has(field.field_name)) {
        await root.FeishuAPI.createField(token, appToken, tableId, field);
      }
    }
  }

  async function isFullyConfigured() {
    const config = await getConfig();
    return Boolean(config.appId && config.appSecret && config.appToken && config.tableId);
  }

  root.QuickPromptAuth = {
    getConfig,
    saveConfig,
    invalidateToken,
    isConfigured,
    isAppConfigured,
    isLoggedIn,
    getUser,
    getValidToken,
    logout,
    setupBitable,
    ensureTableFields,
    isFullyConfigured,
    CONFIG_STORAGE_KEY
  };
})(globalThis);
