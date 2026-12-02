# Node / TypeScript 技术栈评审参考

适用：有 `package.json`、但没有前端框架依赖的库、CLI 与服务。前端项目另读 `react.md`。

## 1. 检测信号

| 信号 | 说明 |
|------|------|
| `package.json` | 必存在；读 `scripts`、`packageManager`、`type` |
| `tsconfig.json` | 存在即 TypeScript；看 `strict` 与 `include` 是否漏掉测试目录 |
| `pnpm-lock.yaml` / `package-lock.json` | 依赖是否被本次 diff 改动 |
| `vitest.config.*` / `jest.config.*` | 测试入口，决定评审时引用哪条命令 |

## 2. 读 diff 的入口

- 入口：`src/index.ts`、`bin/*`（导出面与 CLI 参数解析）；
- 契约：导出的函数签名、`exports` 字段、类型声明文件；
- 配置：`package.json` 的 `files` / `exports` / `engines`，构建脚本与产物目录；
- 迁移：`migrations/`、`scripts/` 下的数据修复脚本（必须可重复执行）。

## 3. 结构与分层

- 模块边界是否被打破：工具函数目录反向依赖业务模块，或业务模块直接读环境变量绕过配置层；
- 是否新增循环依赖；
- 构建产物是否被提交（`dist/`、`dist-server/`、`node_modules/` 一律不进 diff）；
- 类型断言（`as`）是否被用来跳过真实不匹配，而不是收窄。

## 4. 边界与错误路径

- 异步错误是否被 `await` 或 `.catch` 接住，而不是悬空 Promise；
- 错误对象是否保留原因（`cause` / 原始 message），还是被改写成一句泛化文案；
- 空值 / `undefined` / 空数组是否显式分支；`JSON.parse` 是否有失败路径；
- 资源是否有释放路径（文件句柄、监听器、定时器、订阅）。

## 5. 安全

- 外部输入是否校验后再拼路径 / 命令 / SQL；
- 子进程是否用参数数组，避免 `shell: true` 拼接；
- 密钥是否只从环境或配置读取，不进日志、不进错误堆栈；
- 依赖是否新增（新依赖要单独说明，且检查是否只是为了一行工具函数）。

## 6. 可维护性

- 公共类型是否只有一处定义；
- 同一条规则是否有第二份实现（两处校验、两处重试）；
- 是否顺手重构了与 AC 无关的代码（范围外改动记为 major）；
- 测试是否被削弱：跳过、放宽断言、删用例，一律阻断。

## 7. 常见坑

1. `tsc --noEmit` 与 `build` 不是一回事，构建可能因 `composite` / `references` 才报错；
2. `"type": "module"` 下 `require` 不可用，相对导入扩展名与 `moduleResolution` 强相关；
3. 测试脚本里裸 `vitest` 会挂住 CI，必须是 `run` / `--ci`；
4. `pnpm install` 不加 `--frozen-lockfile` 会改锁文件；
5. `--passWithNoTests` 让空测试集也变绿，用例数要单独核。

## 8. 结论判据

| 级别 | 判据 |
|------|------|
| blocker | 数据损坏或丢失；凭据泄漏；命令 / 路径注入；构建产物缺失或 module 解析失败 |
| major | 分层被打破；异步错误未接；契约（导出签名 / `exports`）破坏；测试被削弱 |
| minor | 命名、注释、日志字段、与本次无关的小重构建议 |
