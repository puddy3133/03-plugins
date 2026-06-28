# Prompt Sync Assistant · 提示词同步助手

> Chrome 侧边栏提示词管理插件，支持搜索、复制、简写展开和飞书多维表格云同步。
>
> A Chrome extension for managing reusable prompts with Feishu Bitable cloud sync.

---

## 目录

- [功能一览](#功能一览)
- [安装](#安装)
- [飞书多维表格配置（重要）](#飞书多维表格配置重要)
- [插件配置](#插件配置)
- [日常使用](#日常使用)
- [权限说明](#权限说明)
- [文件结构](#文件结构)
- [许可证](#许可证)

---

## 功能一览

- **侧边栏即时调用**：点击图标打开 Chrome 侧边栏，不遮挡当前页面
- **全文搜索**：标题、正文、分类、简写、标签全部可搜
- **一键复制**：点击复制按钮，剪贴板即取即用
- **简写展开**：在任意网页输入框中输入 `sum@`，自动展开为完整提示词
- **分类管理**：文本 / 生图 / 生视频三种类型，生图支持缩略图预览
- **JSON 导入导出**：批量管理提示词库
- **飞书云同步**：多台电脑通过飞书多维表格自动同步，30 秒轮询

---

## 安装

1. 下载或 clone 本仓库
2. 打开 Chrome，地址栏输入 `chrome://extensions`
3. 开启右上角 **Developer mode**
4. 点击 **Load unpacked**，选择 `prompt-plugin` 目录
5. 更新代码后回到 `chrome://extensions` 点击 **Reload** 即可

---

## 飞书多维表格配置（重要）

插件依赖飞书多维表格（Bitable）作为云端数据存储。你可以选择**手动创建**或**插件自动创建**两种方式。

### 方式一：手动创建（推荐）

手动创建可以让你完全掌控数据结构，适合首次配置。

#### 第 1 步：创建飞书自建应用

1. 访问 [飞书开放平台](https://open.feishu.cn/)，登录后进入「开发者后台」
2. 点击「创建企业自建应用」，填写应用名称和描述
3. 创建完成后，在「凭证与基础信息」页面获取：
   - **App ID**：应用唯一标识，格式如 `cli_xxxxxxxxxxxxxxxx`
   - **App Secret**：应用密钥，用于获取访问令牌

#### 第 2 步：配置应用权限

在应用的「权限管理」页面，添加以下权限：

| 权限名称 | 权限标识 | 说明 |
|---------|---------|------|
| 查看、评论、编辑和管理多维表格 | `bitable:app` | **必选**，读写多维表格数据 |
| 查看、评论和编辑知识库 | `wiki:wiki` | 可选，如需通过知识库访问表格 |

如果你希望插件能自动创建多维表格，还需要添加：

| 权限名称 | 权限标识 | 说明 |
|---------|---------|------|
| 创建多维表格 | `base:app:create` | 可选，允许插件自动建表 |

#### 第 3 步：发布应用

在「版本管理与发布」页面创建版本并发布。如果是企业内部使用，管理员审核通过后即可。

#### 第 4 步：创建飞书多维表格

1. 打开 [飞书云文档](https://feishu.cn/)，新建一个「多维表格」
2. 记录 URL 中的两个关键参数：
   - **App Token**：URL 中 `/base/` 后面的字符串，例如 `https://feishu.cn/base/XXXXXXXX` 中的 `XXXXXXXX`
   - **Table ID**：打开表格后，URL 中 `table=` 参数的值，例如 `tblYYYYYYYY`

   完整 URL 示例：`https://feishu.cn/base/XXXXXXXX?table=tblYYYYYYYY`

#### 第 5 步：创建数据表字段

在多维表格中创建以下 13 个字段（全部为「文本」类型）：

| 字段名称 | 字段类型 | 说明 |
|---------|---------|------|
| `record_id` | 文本 | 记录唯一标识，插件自动生成 |
| `title` | 文本 | 提示词标题 |
| `content` | 文本 | 提示词正文 |
| `category` | 文本 | 分类：提示词 / 任务 / 思考 / 其他 |
| `prompt_type` | 文本 | 类型：text / image / video |
| `thumbnail_url` | 文本 | 缩略图链接（生图类型使用） |
| `shortcut` | 文本 | 简写触发词，如 `sum` |
| `tags` | 文本 | 标签，逗号分隔 |
| `favorite` | 文本 | 是否收藏（true / false） |
| `usage_count` | 文本 | 使用次数 |
| `created_at` | 文本 | 创建时间（毫秒时间戳） |
| `updated_at` | 文本 | 更新时间（毫秒时间戳） |
| `is_deleted` | 文本 | 软删除标记（true / false） |

> **提示**：所有字段类型均设为「文本」即可。插件通过文本格式读写，避免类型转换问题。

#### 第 6 步：授权应用访问表格

1. 打开刚创建的多维表格
2. 点击右上角「...」→「更多」→「添加文档应用」
3. 搜索你创建的应用名称，添加并授予「可编辑」权限

### 方式二：插件自动创建

如果你已为应用添加了 `base:app:create` 权限，可以跳过手动建表：

1. 在插件设置中填入 App ID 和 App Secret
2. 点击「保存并启用同步」
3. 插件会自动创建多维表格和数据表，并填充上述 13 个字段
4. 创建完成后，从设置页复制生成的 App Token 和 Table ID

---

## 插件配置

### 配置项说明

打开插件侧边栏 → 点击右上角设置图标 → 「云同步」区域：

| 配置项 | 说明 | 示例 |
|-------|------|------|
| **App ID** | 飞书自建应用 ID | `cli_xxxxxxxxxxxxxxxx` |
| **App Secret** | 飞书自建应用密钥 | `xxxxxxxxxxxxxxxxxxxxxxxxxx` |
| **App Token** | 多维表格的 App Token | `XXXXXXXXXXXXXXXX` |
| **Table ID** | 数据表的 Table ID | `tblYYYYYYYY` |

### 配置流程

1. **第一台电脑**：填入 App ID + App Secret → 点击「保存并启用同步」
   - 如果已手动创建表格：填入 App Token + Table ID → 保存
   - 如果未创建表格：点击「初始化」让插件自动创建 → 自动填入 App Token + Table ID
2. **其他电脑**：填入相同的 App ID + App Secret + App Token + Table ID → 保存
3. 同步状态显示「已同步」即配置成功

### 同步机制

- **自动同步间隔**：30 秒
- **触发时机**：新增、编辑、删除操作后 0.5 秒延迟同步
- **冲突处理**：以 `updated_at` 时间戳为准，新数据覆盖旧数据
- **离线支持**：本地操作会标记为 dirty，联网后自动推送

---

## 日常使用

### 搜索提示词

打开侧边栏，在搜索框输入关键词，匹配范围包括标题、正文、分类、简写和标签。

### 复制提示词

点击列表项右侧的「复制」按钮，内容即写入剪贴板。

### 新增提示词

1. 点击「新增」按钮
2. 选择类型：文本 / 生图 / 生视频
3. 填写标题、正文、分类、简写（可选）、标签（可选）
4. 生图类型可填写缩略图 URL
5. 保存后自动同步到云端

### 简写展开

在任意网页的输入框中，输入「简写 + 触发符」即可展开。默认触发符为 `@`。

例如：设置简写为 `sum`，在网页输入框中输入 `sum@`，会自动替换为完整提示词内容。

可在设置中修改触发符，支持 `@` `/` `;` `#` 四种。

### JSON 导入导出

- **导出**：设置 → 导出 JSON，下载所有提示词
- **导入**：设置 → 导入 JSON，批量添加提示词

---

## 权限说明

| 权限 | 用途 |
|------|------|
| `storage` | 保存本地提示词库和设置 |
| `clipboardWrite` | 复制按钮写入剪贴板 |
| `sidePanel` | 显示 Chrome 侧边栏 |
| `activeTab` | 配合侧边栏打开当前标签页 |
| `<all_urls>` | 让简写展开功能在任意网页输入框中工作 |

---

## 文件结构

```
prompt-plugin/
├── manifest.json              # Chrome 扩展清单
├── background.js              # Service Worker，管理侧边栏生命周期
├── content-script.js          # 注入网页的脚本，处理简写展开
├── sidepanel.html             # 侧边栏 UI
├── sidepanel.js               # 侧边栏主逻辑
├── styles.css                 # 全局样式
├── auth.js                    # 飞书认证模块
├── feishu-api.js              # 飞书 API 封装
├── sync.js                    # 云同步引擎
├── storage.js                 # 本地存储管理
├── popup.html / popup.js      # 工具栏弹窗（入口）
├── categories.json            # 分类配置
├── seed-prompts.js            # 内置基础提示词
├── seed-image-prompts.js      # 内置生图提示词
├── seed-ai-boost-prompts.js   # 内置工程提示词
├── seed-zz-prompts.js         # 内置精选提示词
├── test-page.html             # 简写展开测试页
├── tools/
│   └── generate-ai-boost-seed.mjs  # 从 ai-boost-awesome-prompts 生成种子数据
└── icons/                     # 扩展图标
    ├── icon16.png
    ├── icon32.png
    ├── icon48.png
    └── icon128.png
```

---

## 许可证

MIT License — 详见 [LICENSE](LICENSE)
