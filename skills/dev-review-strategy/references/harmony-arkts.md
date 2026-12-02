# 鸿蒙 ArkTS 技术栈评审参考

适用：仓库根或模块目录有 `build-profile.json5` / `oh-package.json5` 的 HarmonyOS 应用与元服务。

## 1. 检测信号

| 信号 | 说明 |
|------|------|
| `build-profile.json5` | 必存在；读 `products` / `targets` 与编译模式 |
| `oh-package.json5` | 依赖与 `version`；看是否新增三方库 |
| `entry/src/main/ets/` | 页面与组件目录 |
| `module.json5` | 权限声明与 Ability 配置 |

## 2. 读 diff 的入口

- 入口：`EntryAbility.ets`（生命周期、首屏加载）、`main_pages.json`（路由注册）；
- 契约：`common/constants`、跨模块导出的 interface、`api/` 请求层；
- 配置：`module.json5` 的 `requestPermissions`、`build-profile.json5` 的 `compileSdkVersion`；
- 迁移：本地数据库 `relationalStore` 的版本号与升级脚本。

## 3. 结构与分层

- 页面（`@Entry`）是否只做编排，业务逻辑是否落在 viewmodel / service；
- 组件（`@Component`）是否直接发网络请求；
- 跨模块引用是否走 `oh-package.json5` 声明的依赖，而不是相对路径穿透；
- 是否把 UI kit 组件复制一份到业务目录（第二份正文）。

## 4. 边界与错误路径

- 异步请求是否有 loading / 失败 / 空态；
- `preferences` / `relationalStore` 的读写是否处理异常与关闭；
- 权限被拒后是否有降级路径（不是直接崩）；
- 生命周期 `onPageHide` / `aboutToDisappear` 是否释放定时器与监听。

## 5. 安全

- `module.json5` 是否新增高危权限且无使用说明；
- 明文凭据是否写进 `ets` 或 `resources`；
- WebView 是否开启未经校验的 JS 桥；
- 用户输入是否直接拼进 SQL 或文件路径。

## 6. 可维护性

- 状态管理（`@State` / `@Prop` / `@Link` / `@Observed`）是否用对层级；
- 资源（颜色、字符串、尺寸）是否走 `resources`，而不是硬编码；
- 同一业务规则是否出现第二份实现；
- 组件文件是否过长且混住布局与数据。

## 7. 常见坑

1. `@State` 装饰数组内部元素变更不触发刷新（需要替换引用或 `@Observed`）；
2. 在 `aboutToAppear` 里做耗时同步操作，卡首屏；
3. 忘记在 `main_pages.json` 注册新页面；
4. `oh-package.json5` 改了依赖但没更新 `oh-package-lock.json5`；
5. 编译模式差异（debug / release）下资源路径不一致。

## 8. 结论判据

| 级别 | 判据 |
|------|------|
| blocker | 凭据明文落盘；新增高危权限无说明；编译不过（`hvigorw` 失败） |
| major | 页面直连网络 / 数据层；权限被拒无降级；三态缺失；页面未注册路由 |
| minor | 资源硬编码、装饰器选型、命名与注释 |
