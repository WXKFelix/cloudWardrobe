# 云衣柜 · cloud-wardrobe-ui

Expo 跨端 UI 原型（Web / iOS / Android）

**开发分支**：`cursor/ui-interactive-prototype-6952`

## 快速启动

```bash
git checkout cursor/ui-interactive-prototype-6952
git pull origin cursor/ui-interactive-prototype-6952
npm install
npm run web:diagnose   # 先诊断
npm run web:clear      # 再启动
```

**访问地址：http://localhost:19006**

## 关于 `npm run web` 一直“停在那里”

这是 **正常现象**，不是卡死。

Expo 是开发服务器，启动后会 **一直运行**，终端显示类似：

```
Starting Metro Bundler
Waiting on http://localhost:8081
Logs for your project will appear below.
```

看到这行就表示 **已经启动成功**。此时：

1. **不要关闭终端**（关了服务就停了）
2. **手动打开浏览器**访问：http://localhost:8081
3. 首次启动需等待 **30 秒～2 分钟** 完成首次打包（会显示 `Web Bundled xxx ms`）

按 `Ctrl + C` 可停止服务。

## 访问地址

**http://localhost:19006**

---

## ⚠️ Node 版本要求（必读）

| 你的版本 | 结果 |
|----------|------|
| **v20.x LTS** | ✅ 推荐，完美运行 |
| v18 / v22 | ⚠️ 可用，建议换 20 |
| **v23 / v24** | ❌ **Expo 不支持，Metro 会卡在 Starting Metro Bundler** |

### Windows：没有 nvm？直接安装 Node 20（推荐）

你看到的 `nvm : The term 'nvm' is not recognized` 说明 **本机未安装 nvm**，不必装 nvm，按下面做即可：

1. **卸载 Node 24**（若已安装）  
   `设置` → `应用` → 搜索 **Node.js** → 卸载

2. **下载 Node 20 LTS 安装包**  
   https://nodejs.org/en/download/prebuilt-installer  
   - Version: **20.x LTS**  
   - Platform: **Windows**  
   - 下载 `.msi` 并一路下一步安装

3. **关闭所有 PowerShell / 终端窗口，重新打开一个新窗口**

4. **确认版本**（必须是 v20，不能仍是 v24.14.0）：

```powershell
node -v
# 应显示 v20.x.x
```

5. **回到项目重装依赖并启动**：

```powershell
cd D:\Code\cloudWardrobe-ui
taskkill /F /IM node.exe 2>$null
Remove-Item -Recurse -Force node_modules, .expo -ErrorAction SilentlyContinue
Remove-Item package-lock.json -ErrorAction SilentlyContinue
npm install
npm run web:clear
```

浏览器打开：**http://localhost:19006**

### 可选：以后想管理多个 Node 版本再用 nvm-windows

仅当你需要同时保留 Node 20 和 24 时才装：

- 下载：https://github.com/coreybutler/nvm-windows/releases  
- 安装后（管理员 PowerShell）：`nvm install 20` → `nvm use 20`

## 常见问题

### Windows：一直卡在 `Starting Metro Bundler`（最常见）

按顺序 **完整执行**（不要跳步）：

```powershell
# 0. 【必做】检查 Node 版本 — v24/v23 会导致 Metro 永久卡死！
node -v
# 必须是 v18 / v20 / v22，推荐 v20 LTS
# 你当前若是 v24.x，请按下方「切换 Node 版本」操作

# 1. 拉最新代码
cd D:\Code\cloudWardrobe-ui
git pull origin cursor/ui-interactive-prototype-6952

# 2. 彻底清理
taskkill /F /IM node.exe
Remove-Item -Recurse -Force node_modules, .expo -ErrorAction SilentlyContinue

# 3. 重新安装
npm install

# 4. 诊断（必须全部 ✅）
npm run web:diagnose

# 5. 清缓存启动（耐心等待 1~3 分钟）
npm run web:clear
```

**成功标志**（按顺序出现）：

```
Starting Metro Bundler
Waiting on http://localhost:19006    ← 出现这行说明已启动
Web Bundled xxxx ms ...                ← 出现这行说明可以打开浏览器
```

浏览器访问：**http://localhost:19006**

---

### 备用方案：不用 Metro 开发服务器（若上面仍卡住）

直接打包成静态网页预览（更稳定）：

```powershell
npm run web:preview
```

然后打开 **http://localhost:19006**（每次改代码需重新运行）

---

### 一直加载、不出现访问地址

**常见原因：`assets/` 图片损坏**（仅 8 字节的假 PNG 会导致 Metro 卡住）。

拉取最新代码后 assets 应 > 500 字节。

---

### Windows：端口被占用 / 启动后直接回到命令行

通常是 **上次 Expo 没关干净**，端口被残留 `node.exe` 占用。

**PowerShell 按顺序执行：**

```powershell
# 1. 清理占用端口的进程
npm run kill-ports

# 2. 若仍失败，手动结束所有 node（会关掉其他 Node 项目）
taskkill /F /IM node.exe

# 3. 清缓存重新启动
npm run web:clear
```

启动成功后终端应 **一直保持运行**，并出现：

```
Waiting on http://localhost:19006
Web Bundled xxxx ms ...
```

然后浏览器打开：**http://localhost:19006**

> 如果 `Starting Metro Bundler` 后立刻回到 `PS D:\...>` 提示符，说明进程已退出，请把完整报错截图发出来，或运行：
> `npx expo start --web --port 19006 --clear` 查看红色错误信息。

### 启动很慢 / 改了代码不生效

```bash
npm run web:clear
```

### Mac / Linux：端口被占用

```bash
lsof -i :19006
npx expo start --web --port 19007
```

### 登录快速体验

- 账号：`demo`
- 密码：`demo1234`

### Android 拍照和相册选图都报 `E_MODULE_NOT_FOUND`

**已验证设备**：华为 Mate 40 Pro，HarmonyOS 4.2.0。相机权限为「仅使用时允许」。修复后用户在真机确认拍照和相册选图恢复正常。

**故障表现**：点拍照后相机不弹出，录入页显示 `camera-native / E_MODULE_NOT_FOUND`。相册能打开，点 **SELECT** 后没有照片预览，录入页显示 `library-native / E_MODULE_NOT_FOUND`。

**原因与修复**：两条路径都需要 Expo 的原生缓存目录。拍照在启动相机之前创建临时文件，选图则在收到系统返回之后复制照片。此次将此前嵌套在 Expo 下的 `expo-file-system` 提升为项目直接依赖，使 Android 自动链接能解析该模块。修复提交为 [`f4b7871`](https://github.com/WXKFelix/cloudWardrobe/commit/f4b7871ab5a4020d157a512a05953ceebb28b037)。

**复查步骤**

1. 对照 EAS 构建详情确认已安装 APK 的提交，并在录入页分别复现拍照和选图，记录错误阶段及错误码。应用版本号 `1.0.0` 可能在多次内测构建间相同。
2. 在项目根目录执行以下命令，确认 Android 自动链接输出的 `modules` 包含 `expo-file-system` 和 `expo-image-picker`。如果缺失，检查 `package.json` 和锁文件中是否存在与当前 Expo SDK 匹配的依赖。

   ```powershell
   npm ci
   npx expo-modules-autolinking resolve --platform android --json
   ```

3. 原生依赖修复需要重新构建 APK。执行 `npx eas-cli@latest build --platform android --profile preview`，安装本次构建产物。
4. 在真机分别验证「拍照 → 确认 → 显示照片预览」和「相册选图 → 确认 → 显示照片预览」。如果预览正常但自动识别失败，继续查试穿服务的 `/recognize-clothing` 请求。若模块已链接却仍有 `E_MODULE_NOT_FOUND`，用 `adb logcat` 查实际缺失的模块，再决定修复哪项依赖。

## 脚本说明

| 命令 | 说明 |
|------|------|
| `npm run web:diagnose` | 启动前诊断（Node/资源/配置） |
| `npm run web` | 启动 Web 开发服务器（端口 19006） |
| `npm run web:clear` | 清缓存后启动（排查卡死首选） |
| `npm run web:preview` | 静态打包预览（Metro 卡死时的备用方案） |
| `npm run kill-ports` | Windows：清理占用端口 |
| `npm run start` | Expo 通用启动（可选平台） |

## 文档

见 [docs/README.md](./docs/README.md)

## 单件上衣试穿（本地开发）

使用 Node.js 22。在 `services/CloudWardrobe` 安装依赖，将 `.env.example` 复制为 `.env`，填入 阿里云百炼华北 2（北京）地域的 API Key `DASHSCOPE_API_KEY`，然后运行 `npm run try-on`。试穿服务默认监听 `127.0.0.1:8787`，无需启动 PostgreSQL。密钥仅配置在服务端。试穿使用百炼 `qwen-image-2.0-pro` 双图编辑，直接发送两张输入图，输出使用百炼返回的临时结果链接。

使用百炼业务空间密钥时，在后端 `.env` 设置 `DASHSCOPE_BASE_URL=https://<WorkspaceId>.cn-beijing.maas.aliyuncs.com/api/v1`。可从控制台复制按量付费地址的域名，将结尾的 `/compatible-mode/v1` 改为 `/api/v1`。图像编辑请求使用这个地址。修改后重启后端。

另开终端，在项目根目录运行 `npm run web`，使用 `http://localhost:19006` 访问。录入一件有清晰正面照片的「上衣」，打开衣物详情，选择本人照片并点「生成上身预览」。Web 开发服务器使用其他地址时，在服务端设置 `TRY_ON_WEB_ORIGIN`。前端可用 `EXPO_PUBLIC_TRY_ON_API_URL` 指定服务地址。

如需在真机联调，可在受信任的局域网将服务端 `TRY_ON_HOST` 设为电脑的局域网 IP，同时把前端 `EXPO_PUBLIC_TRY_ON_API_URL` 设为对应的 HTTP 地址和端口。这个本地服务暂未接入账号鉴权，部署到公网前需加鉴权与用户额度限制。
