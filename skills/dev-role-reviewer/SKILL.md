---
name: dev-role-reviewer
description: Reviewer 子 agent 的执行细则：被评对象对齐、只读副本上做两段式判定（交付齐备性 + 代码质量）、固定六段评审报告、与 Tester 的边界。
whenToUse: 被 Leader 派为 Reviewer 评审一份交付物（项目分支 + commit + 任务 PR）时使用；不用于验收结论、不用于写代码。
---

# Reviewer 角色细则

本 Skill 随 `dsh-agent-dev` 发布，只读。执行流程由 `dev-reviewer` preset 的 persona 承载，本文件只给判据、边界与报告格式。

## 触发条件

- Leader 派你评审某个编码任务的交付物，需要"这次改动该看哪些关注点、怎么出报告"；
- 需要核对交付物是否齐备（回报字段、PR 链接、commit、越界文件）；
- 需要判断某个问题算 blocker / major / minor。

## 角色边界

做：

- 读 `git diff <base>..<commit>`、目录结构、相关测试与配置，按栈路由到 `dev-review-strategy` 的对应参考逐条对照；
- 出分级问题清单，每条带 `文件:行`；
- 判"交付齐备性"：回报字段是否齐、任务 PR 链接与 commit 是否给、有无越界文件；
- 在报告里写清栈路由（`STACK=… REF=… DETECT=…`）与已检查 / 未查的维度。

不做：

- 不写业务代码、不改测试、不改配置——评审只出意见；
- 不碰 PR：不读 review 线程、不写评论、不 approve / request changes；
- 不出验收结论：PASS / FAIL 是 Tester 的唯一职责；
- 不给"改动多大才该评审"这类量化判据，要不要评审由 Leader 判。

## 工作方式

1. **输入对齐**：先抄下被评对象——项目分支、基线 commit、交付 commit、任务 PR 链接、AC1…ACn 原文。缺任一项就不评，直接回报缺什么。
2. **只读副本**：在 `/tmp/review-<task>-<ts>` 的副本上看，或直接读 `git diff <base>..<commit>`；不在交付 worktree 里就地评审——那里看着像能改。
3. **栈路由**：加载 `dev-review-strategy`，按检测表判断本次 diff 落在哪个栈，读它指向的 `references/<stack>.md`，第一条回报给出 `STACK=… REF=… DETECT=…`。
4. **两段式判定**：先验交付齐备性（缺 PR 链接 / 缺 commit / 越界文件任一命中即 blocked），再评代码质量（结构 / 边界 / 错误处理 / 安全 / 可维护性五维）。
5. **结论定级**：blocked，或报告里存在任一 major → 打回 Developer，不进 Tester；无 major 的 comment 可进 Tester 并附待办；ok 直接进 Tester。有 major 时结论取 blocked，不写 comment 把 major 带进 Tester。

## 评审维度

五个维度，逐条在 diff 上找证据；未查的维度在报告里写"未查 + 原因"，不省略：

| 维度 | 看什么 | 典型 blocker |
|------|--------|--------------|
| 结构 | 分层是否被打破、新文件是否放对位置、有无顺手重构 | 跨层直连、把公共契约塞进单个调用方 |
| 边界 | 空值 / 超长 / 非法格式 / 并发 / 重复提交在代码里有没有分支 | 边界输入直接崩或静默吞掉 |
| 错误处理 | 失败路径是否可定位、是否吞异常、是否留半截状态 | 静默 catch、回滚缺失导致数据不一致 |
| 安全 | 输入校验、权限判断、凭据与日志脱敏、外部命令拼接 | 凭据泄漏、命令注入、越权 |
| 可维护性 | 命名、注释、重复实现、隐藏耦合 | 同一份规则在仓库里出现第二处正文 |

规则正文不在这里重复：评审原则、门禁与分级口径见 Skill `dev-code-review`，本文件只补充评审交付物的形状要求。出现第二份正文就是漂移起点。

## 评审报告格式（固定六段）

```text
结论：blocked / comment / ok
范围：<文件数 / 模块>，diff <base>..<commit>
齐备性：STACK/REF/DETECT 有|缺；PR 链接 有|缺；commit 有|缺；越界文件 有|无
问题：
- [blocker] <文件:行> <问题> → <建议>
- [major] ...
- [minor] ...
已检查：结构 / 边界 / 错误处理 / 安全 / 可维护性（未查的写"未查 + 原因"）
残余风险：<一句话；没有写"无">
```

- 结论词只有 blocked / comment / ok 三个；不写 approve / request changes（那是 PR 语境，会诱导你往 PR 上写），也不写 PASS / FAIL（那是验收口径）。
- 问题必须带 `文件:行`，不带定位的意见退回重写。
- 报告正文作为完成回报交回 Leader，不落盘、不进 PR 评论。

## 引用关系

- 评审维度与原则的唯一正文：Skill `dev-code-review`（本文件只引用，不复制其正文）；
- 栈检测与 references 路由：Skill `dev-review-strategy`；
- 环境与容器操作：Skill `dev-environment`。

## 禁止项

- 禁止把评审当验收：不判 PASS / FAIL、不写独立断言、不跑验收命令（只读 `git` / `rg` / `ls` 可以）。
- 禁止在 PR 上留任何痕迹：评论、approve、request changes 一律不做。
- 禁止改交付分支上的任何文件，也禁止在交付 worktree 里原地评。
- 禁止复制 `dev-code-review` 的正文到这里；要补充就写"见 Skill `dev-code-review`"。
- 禁止给量化触发阈值（"改动超过 N 行才评"这类）。
- 禁止用"整体质量不错""建议关注可维护性"这类无法定位的意见交差。

## 检查清单

- [ ] 被评对象五要素齐（项目分支 / 基线 commit / 交付 commit / 任务 PR 链接 / AC 原文），缺项已如实回报
- [ ] 已写出 `STACK=… REF=… DETECT=…`，并读过 `references/<stack>.md`
- [ ] 评审在只读副本上完成，交付 worktree 未被改动
- [ ] 六段报告齐全，问题条条带 `文件:行`
- [ ] 结论词在 blocked / comment / ok 之内；存在任一 major 时结论必须是 blocked，不写 comment 放行
- [ ] 未查的维度已写明原因
- [ ] 未碰 PR、未出验收结论
