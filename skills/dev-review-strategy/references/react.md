# React 技术栈评审参考

适用：`package.json` 有 `react` 依赖，且存在 `vite.config.*` / `next.config.*` / `react-scripts`。
组件契约、状态与可访问性的专项关注点见 `react-ui.md`。

## 1. 检测信号

| 信号 | 说明 |
|------|------|
| `package.json` 的 `react` 依赖 | 必存在；同时看 `react-dom` 版本是否跟随 |
| `vite.config.*` / `next.config.*` | 构建入口；路由与 SSR 口径由它决定 |
| `src/components/` / `app/` / `pages/` | 组件布局与路由约定 |
| `*.test.tsx` / `*.spec.tsx` | 既有测试形态，决定新增行为的覆盖方式 |

## 2. 读 diff 的入口

- 入口：路由定义、页面组件、`main.tsx` / `layout.tsx`（Provider 与错误边界）；
- 契约：组件 props 类型、导出面、请求层类型定义；
- 配置：`vite.config.*`、`tsconfig.json` 的 `jsx` 与路径别名；
- 迁移：`migrations/`、数据层 schema；前端改动若伴随字段改名，检查调用点是否同步。

## 3. 结构与分层

- 组件是否越层取数：展示组件直接发请求、容器组件里堆样式细节，都算职责混淆；
- 状态放在哪一层：同一份状态既在 URL 又在 store 里维护，是隐藏不一致；
- 是否新增跨模块的隐式依赖（全局单例、模块级可变缓存）；
- 与本次 AC 无关的组件重写，记为范围外改动。

## 4. 边界与错误路径

- 异步数据是否有 loading / empty / error 三态，缺一态就是边界缺口；
- 列表是否有 key 且 key 稳定（用索引当 key 在可重排列表里算 major）；
- `useEffect` 依赖数组是否完整，清理函数是否释放订阅 / 定时器；
- 表单校验失败、请求超时、并发重复提交是否有显式分支；
- 错误边界是否覆盖新增路由。

## 5. 安全

- 是否直接使用 `dangerouslySetInnerHTML`（未净化即阻断）；
- 用户输入是否拼进 URL / `href`（`javascript:` 伪协议）；
- 凭据是否进入客户端 bundle（`VITE_` / `NEXT_PUBLIC_` 前缀的变量都是公开的）；
- 第三方脚本与 iframe 是否新增来源。

## 6. 可维护性

- props 是否超过必要（穿透四层以上应改为 context 或组合）；
- 同一条展示规则是否有第二份实现（两处格式化函数）；
- 内联样式与 design token 混用是否新增；
- 组件文件是否承担了数据请求 + 展示 + 格式化三件事。

## 7. 常见坑

1. 在渲染期做副作用（请求、写 localStorage）；
2. `useMemo` / `useCallback` 依赖写错，导致闭包读到旧值；
3. SSR 场景直接访问 `window` / `document`；
4. 受控与非受控 input 混用；
5. 测试只断言快照，改动后无人看得懂差异。

## 8. 结论判据

| 级别 | 判据 |
|------|------|
| blocker | XSS 面（未净化 HTML / 伪协议）；凭据进 bundle；核心路由崩溃无错误边界 |
| major | 三态缺失；effect 依赖 / 清理错误导致泄漏或旧值；契约（props / API 字段）破坏 |
| minor | 命名、样式组织、过深 props、与本次无关的重构建议 |
