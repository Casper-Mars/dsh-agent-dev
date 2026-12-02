---
name: dev-review-strategy
description: 评审策略只做栈检测与路由：按清单文件判断本次 diff 落在哪个技术栈，指向对应 references/<stack>.md，并给出通用评审原则与未识别栈兜底。
whenToUse: 拿到一个 diff 要判断"该按哪些关注点看"时使用；只能读、不写断言、不判验收。
---

# 评审策略（检测 → 路由）

本 Skill **只负责判断技术栈并把你送到对应参考文档**，不在这里堆具体栈的评审细则。
细则、分级判据全在 `references/<stack>.md`；评审维度与原则的唯一正文是 Skill `dev-code-review`（只引用，不复制）。

## 触发条件

- 拿到一个交付 diff，不知道该按哪些关注点看；
- 改动跨了配置层（依赖 / 构建脚本 / CI）需要重新确认关注点；
- 判断"这几个维度我到底查了没有"缺少依据。

## 第一步：栈检测（按顺序判定，命中即停）

在仓库根目录看清单文件，按下表从上到下匹配，**只选一个主栈**：

| 顺序 | 检测信号（文件） | 技术栈 | 路由 |
|------|------------------|--------|------|
| 1 | `build-profile.json5` 或 `oh-package.json5` | 鸿蒙 ArkTS | `references/harmony-arkts.md` |
| 2 | `go.mod` | Go | `references/go.md` |
| 3 | `pyproject.toml` 或 `requirements.txt` | Python | `references/python.md` |
| 4 | `package.json` + `react` 依赖（且存在 `vite.config.*` / `next.config.*` / `react-scripts`） | React | `references/react.md` |
| 5 | `package.json`（无前端框架） | Node / TypeScript | `references/node-ts.md` |

补充判定：

- 多栈仓库（monorepo）按**改动落点**选：diff 只碰 `packages/api` 就只看它自己的 `package.json`；
  同时有 `react` 与后端代码时看本次 diff 触及的目录；
- 命中两条以上且无法区分 → 在报告里写清歧义并回报 Leader，不要两套细则都套；
- 前端组件类改动除 `references/react.md` 外，另读 `references/react-ui.md`（组件契约、状态与可访问性专项）。

## 第二步：读对应参考（硬要求）

先写出路由声明，再读文件：

```text
STACK=<stack> REF=references/<stack>.md DETECT=<命中的清单文件>
```

- 未写出这一行、或报告里说不出命令级依据，视为本次评审未完成栈路由；
- 路由格式与 `dev-test-strategy` 完全一致：Leader 只认一种回报格式；
- 参考文档固定包含：检测信号、读 diff 的入口、结构与分层、边界与错误路径、安全、可维护性、常见坑、结论判据。

## 通用评审原则

- **分级只看影响**：能不能造成数据损坏、凭据泄漏、契约破坏，决定它算 blocker 还是 minor，与修起来难不难无关；
- **问题必须可定位**：每条意见带 `文件:行`，写不出定位的意见不写；
- **不复述风格偏好**：缩进、命名口味、与本次改动无关的重构建议，不写成问题；
- **只读**：评审不跑会改状态的命令，只读 `git` / `rg` / `ls` / 读文件；
- **一段一判**：齐备性与代码质量分两段给结论，缺 PR 链接这类齐备性问题不要混进代码质量意见里。

## 未识别栈的兜底

没有命中任何检测信号时，按以下顺序处理，并把结论写进报告：

1. 找仓库自述与规范线索：`README*`、`CONTRIBUTING*`、`CODE_REVIEW*`、`.editorconfig`、`Makefile`；
2. 找 CI 配置（`.github/workflows/*.yml`、`.gitlab-ci.yml`）里实际执行的门禁命令，**以 CI 为准**；
3. 两者都没有 → 只按内建五维（结构 / 边界 / 错误处理 / 安全 / 可维护性）评审，并标注"无仓库规范依据"。

企业规范的接入方式就是加 ref：往 `dev-review-strategy/references/` 加一份文档、在检测表加一行路由即可，不改配置、不读环境变量、不加占位字段。

## 禁止项

- 禁止在本文件堆具体栈的评审细则（会与 references 漂移）；
- 禁止写数字阈值（"改动超过 N 行才评审""超过 N 处即 blocker"）；
- 禁止复制 `dev-code-review` 的正文；需要复述规则时写"见 Skill `dev-code-review`"；
- 禁止在没读 `references/<stack>.md` 的情况下出评审意见；
- 禁止把"没跑测试"当作 blocker 结论——评审只读代码与测试代码，跑测试是 Tester 的事。

## 检查清单

- [ ] 已按检测表命中唯一主栈，并记录了依据文件
- [ ] 已写出 `STACK=… REF=… DETECT=…` 并读过对应 `references/<stack>.md`
- [ ] 五维逐条查过，未查的维度写"未查 + 原因"
- [ ] 问题条条带 `文件:行`，分级按影响而非工作量
- [ ] 未识别栈时已按兜底顺序取证并标注"无仓库规范依据"
- [ ] 全程只读，未跑改状态命令、未写断言
