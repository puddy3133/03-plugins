(function (root) {
  const API_BASE = "https://open.feishu.cn/open-apis";

  async function safeJson(res) {
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch (error) {
      const preview = text.slice(0, 200).replace(/\s+/g, " ");
      throw new Error(`飞书返回了非 JSON 响应 (HTTP ${res.status}): ${preview}`);
    }
  }

  const FeishuAPI = {
    async getTenantAccessToken(appId, appSecret) {
      const cleanAppId = String(appId || "").trim();
      const cleanAppSecret = String(appSecret || "").trim();

      const res = await fetch(`${API_BASE}/auth/v3/tenant_access_token/internal`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ app_id: cleanAppId, app_secret: cleanAppSecret })
      });
      const data = await safeJson(res);
      if (data.code !== 0) {
        throw new Error(`获取飞书凭证失败: ${data.msg || JSON.stringify(data)}`);
      }
      return data.tenant_access_token;
    },

    async getQRCode(appId, appSecret) {
      const tenantToken = await this.getTenantAccessToken(appId, appSecret);
      const res = await fetch(`${API_BASE}/authen/v1/qrcode`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${tenantToken}`
        },
        body: JSON.stringify({})
      });
      const data = await safeJson(res);
      if (data.code !== 0) {
        throw new Error(`获取二维码失败: ${data.msg || JSON.stringify(data)}`);
      }
      return {
        qrcodeUrl: data.data.qrcode,
        token: data.data.token
      };
    },

    async pollQRCodeStatus(appId, appSecret, qrcodeToken) {
      const tenantToken = await this.getTenantAccessToken(appId, appSecret);
      const res = await fetch(`${API_BASE}/authen/v1/qrcode/${qrcodeToken}/verify`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${tenantToken}`
        }
      });
      const data = await safeJson(res);
      return {
        status: data.data?.status || "waiting",
        code: data.data?.code || null
      };
    },

    async exchangeCodeForToken(appId, appSecret, code) {
      const tenantToken = await this.getTenantAccessToken(appId, appSecret);
      const res = await fetch(`${API_BASE}/authen/v1/oidc/access_token`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${tenantToken}`
        },
        body: JSON.stringify({ grant_type: "authorization_code", code })
      });
      const data = await safeJson(res);
      if (data.code !== 0) {
        throw new Error(`换取 token 失败: ${data.msg || JSON.stringify(data)}`);
      }
      return {
        accessToken: data.data.access_token,
        refreshToken: data.data.refresh_token,
        expiresAt: Date.now() + data.data.expires_in * 1000,
        user: {
          openId: data.data.open_id,
          name: data.data.name,
          avatar: data.data.avatar_url
        }
      };
    },

    async refreshUserToken(appId, appSecret, refreshToken) {
      const tenantToken = await this.getTenantAccessToken(appId, appSecret);
      const res = await fetch(`${API_BASE}/authen/v1/oidc/refresh_access_token`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${tenantToken}`
        },
        body: JSON.stringify({ grant_type: "refresh_token", refresh_token: refreshToken })
      });
      const data = await safeJson(res);
      if (data.code !== 0) {
        throw new Error(`刷新 token 失败: ${data.msg || JSON.stringify(data)}`);
      }
      return {
        accessToken: data.data.access_token,
        refreshToken: data.data.refresh_token,
        expiresAt: Date.now() + data.data.expires_in * 1000
      };
    },

    async getUserInfo(userToken) {
      const res = await fetch(`${API_BASE}/authen/v1/user_info`, {
        headers: { Authorization: `Bearer ${userToken}` }
      });
      const data = await safeJson(res);
      if (data.code !== 0) {
        throw new Error(`获取用户信息失败: ${data.msg || JSON.stringify(data)}`);
      }
      return data.data;
    },

    async listRecords(userToken, appToken, tableId, pageSize = 100, pageToken) {
      if (!appToken || !tableId) {
        throw new Error("多维表格尚未创建成功：App Token 或 Table ID 为空，请检查应用权限");
      }
      let url = `${API_BASE}/bitable/v1/apps/${appToken}/tables/${tableId}/records?page_size=${pageSize}`;
      if (pageToken) {
        url += `&page_token=${pageToken}`;
      }

      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${userToken}` }
      });
      const data = await safeJson(res);
      if (data.code !== 0) {
        throw new Error(`获取记录失败: ${data.msg || JSON.stringify(data)}`);
      }
      return {
        items: data.data.items || [],
        hasMore: data.data.has_more || false,
        pageToken: data.data.page_token
      };
    },

    async getRecord(userToken, appToken, tableId, recordId) {
      const res = await fetch(`${API_BASE}/bitable/v1/apps/${appToken}/tables/${tableId}/records/${recordId}`, {
        headers: { Authorization: `Bearer ${userToken}` }
      });
      const data = await safeJson(res);
      if (data.code !== 0) {
        throw new Error(`获取记录失败: ${data.msg || JSON.stringify(data)}`);
      }
      return data.data.record;
    },

    async createRecord(userToken, appToken, tableId, fields) {
      const res = await fetch(`${API_BASE}/bitable/v1/apps/${appToken}/tables/${tableId}/records`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${userToken}`
        },
        body: JSON.stringify({ fields })
      });
      const data = await safeJson(res);
      if (data.code !== 0) {
        throw new Error(`创建记录失败: ${data.msg || JSON.stringify(data)}`);
      }
      return data.data.record;
    },

    async updateRecord(userToken, appToken, tableId, recordId, fields) {
      const res = await fetch(`${API_BASE}/bitable/v1/apps/${appToken}/tables/${tableId}/records/${recordId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${userToken}`
        },
        body: JSON.stringify({ fields })
      });
      const data = await safeJson(res);
      if (data.code !== 0) {
        throw new Error(`更新记录失败: ${data.msg || JSON.stringify(data)}`);
      }
      return data.data.record;
    },

    async batchUpdateRecords(userToken, appToken, tableId, records) {
      const res = await fetch(`${API_BASE}/bitable/v1/apps/${appToken}/tables/${tableId}/records/batch_update`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${userToken}`
        },
        body: JSON.stringify({ records })
      });
      const data = await safeJson(res);
      if (data.code !== 0) {
        throw new Error(`批量更新失败: ${data.msg || JSON.stringify(data)}`);
      }
      return data.data.records;
    },

    async batchCreateRecords(userToken, appToken, tableId, records) {
      const res = await fetch(`${API_BASE}/bitable/v1/apps/${appToken}/tables/${tableId}/records/batch_create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${userToken}`
        },
        body: JSON.stringify({ records })
      });
      const data = await safeJson(res);
      if (data.code !== 0) {
        throw new Error(`批量创建失败: ${data.msg || JSON.stringify(data)}`);
      }
      return data.data.records;
    },

    async batchDeleteRecords(userToken, appToken, tableId, recordIds) {
      const res = await fetch(`${API_BASE}/bitable/v1/apps/${appToken}/tables/${tableId}/records/batch_delete`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${userToken}`
        },
        body: JSON.stringify({ records: recordIds })
      });
      const data = await safeJson(res);
      if (data.code !== 0) {
        throw new Error(`批量删除失败: ${data.msg || JSON.stringify(data)}`);
      }
      return data.data;
    },

    async listFields(userToken, appToken, tableId) {
      const res = await fetch(`${API_BASE}/bitable/v1/apps/${appToken}/tables/${tableId}/fields`, {
        headers: { Authorization: `Bearer ${userToken}` }
      });
      const data = await safeJson(res);
      if (data.code !== 0) {
        throw new Error(`获取字段失败: ${data.msg || JSON.stringify(data)}`);
      }
      return data.data.items || [];
    },

    async createField(userToken, appToken, tableId, field) {
      const res = await fetch(`${API_BASE}/bitable/v1/apps/${appToken}/tables/${tableId}/fields`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${userToken}`
        },
        body: JSON.stringify(field)
      });
      const data = await safeJson(res);
      if (data.code !== 0) {
        throw new Error(`创建字段失败: ${data.msg || JSON.stringify(data)}`);
      }
      return data.data.field;
    },

    async createBitable(userToken, name) {
      const res = await fetch(`${API_BASE}/bitable/v1/apps`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${userToken}`
        },
        body: JSON.stringify({ name })
      });
      const data = await safeJson(res);
      if (data.code !== 0) {
        throw new Error(`创建多维表格失败: ${data.msg || JSON.stringify(data)}`);
      }
      return data.data.app;
    },

    async createTable(userToken, appToken, tableName, fields) {
      const res = await fetch(`${API_BASE}/bitable/v1/apps/${appToken}/tables`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${userToken}`
        },
        body: JSON.stringify({
          table: { name: tableName, fields }
        })
      });
      const data = await safeJson(res);
      if (data.code !== 0) {
        throw new Error(`创建数据表失败: ${data.msg || JSON.stringify(data)}`);
      }
      return data.data;
    },

    itemToFields(item) {
      return {
        record_id: String(item.id || ""),
        title: String(item.title || ""),
        content: String(item.content || ""),
        category: String(item.category || ""),
        prompt_type: String(item.promptType || "text"),
        thumbnail_url: String(item.previewImage?.thumbnailUrl || item.previewImage?.fullUrl || ""),
        shortcut: String(item.shortcut || ""),
        tags: (item.tags || []).join(", "),
        favorite: Boolean(item.favorite),
        usage_count: Number(item.usageCount) || 0,
        created_at: item.createdAt ? new Date(item.createdAt).getTime() : Date.now(),
        updated_at: item.updatedAt ? new Date(item.updatedAt).getTime() : Date.now(),
        is_deleted: false
      };
    },

    itemToUpdateFields(item) {
      const fields = this.itemToFields(item);
      delete fields.record_id;
      return fields;
    },

    fieldsToItem(fields) {
      const favRaw = fields.favorite;
      const createdRaw = fields.created_at;
      const updatedRaw = fields.updated_at;
      return {
        id: String(fields.record_id || ""),
        title: String(fields.title || ""),
        content: String(fields.content || ""),
        category: String(fields.category || ""),
        promptType: String(fields.prompt_type || "text"),
        shortcut: String(fields.shortcut || ""),
        tags: fields.tags ? String(fields.tags).split(",").map((t) => t.trim()).filter(Boolean) : [],
        favorite: favRaw === true || favRaw === "true",
        usageCount: Number(fields.usage_count) || 0,
        createdAt: createdRaw ? new Date(typeof createdRaw === "number" ? createdRaw : String(createdRaw)).toISOString() : new Date().toISOString(),
        updatedAt: updatedRaw ? new Date(typeof updatedRaw === "number" ? updatedRaw : String(updatedRaw)).toISOString() : new Date().toISOString(),
        previewImage: fields.thumbnail_url
          ? {
              thumbnailUrl: String(fields.thumbnail_url),
              fullUrl: String(fields.thumbnail_url),
              alt: String(fields.title || "")
            }
          : undefined
      };
    },

    getTableFields() {
      return [
        { field_name: "record_id", type: 1 },
        { field_name: "title", type: 1 },
        { field_name: "content", type: 1 },
        { field_name: "category", type: 1 },
        { field_name: "prompt_type", type: 1 },
        { field_name: "thumbnail_url", type: 1 },
        { field_name: "shortcut", type: 1 },
        { field_name: "tags", type: 1 },
        { field_name: "favorite", type: 1 },
        { field_name: "usage_count", type: 1 },
        { field_name: "created_at", type: 1 },
        { field_name: "updated_at", type: 1 },
        { field_name: "is_deleted", type: 1 }
      ];
    }
  };

  root.FeishuAPI = FeishuAPI;
})(globalThis);
