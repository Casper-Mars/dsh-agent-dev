# AGENTS.md

面向**在本仓库工作的 agent**。人类安装与使用说明见 [README.md](./README.md)。

## 1. 这个仓库是什么

`@casper-mars/dsh-agent-dev` 是 dsh 的开发领域**原生单包**，产物是「人设 + 只读 Skill + agent preset」，不是业务应用。

- **原生单包**：不依赖任何外部 agent core 包；`dsh plugin add` 装本包即可。
- **零工具**：本包不声明任何 tools 实现（无 `tools()`，也无 `toolNames` 字段）；文件 / 命令 / 技能 /
  待办 / 子 agent 能力全部由 `cordis.patch.yml` 的 preset 组合 dsh 内置插件提供。
- **零状态**：不写盘、不建资产目录、没有 bootstrap；领域 Skill 只从包内 `skills/` 读取并在运行时注册。
- **只读 Skill**：0.2.0 起没有进化能力，Skill 正文不会被运行时改写。
- **两层模型**：角色只住 persona，技术栈一个栈一份 skill。Leader 人设唯一来源是 `src/persona/LEADER.md`（正文原文），
  由 `src/persona.ts` 读取后以 `LEADER_PERSONA` 导出，再由插件注入 **depth 0 根会话**，`preset-dev-leader` 不挂 persona；
  Developer / Tester / Reviewer 的人设是 `cordis.patch.yml` 里各自 preset 的 persona prefix。角色**不再有 skill**。
- **环境基线**：dsh `>=0.2.1-rc.2 <0.3.0`（已验证 `0.2.1-rc.2` 与 `0.2.2-rc.1`）、Node ≥ `22.19.0`、pnpm ≥ `11.7.0`。
  兼容范围**唯一真源**是 `package.json` 的 `engines.dsh`：dsh 安装插件时读它，不满足直接拒绝安装。

改代码前先确认改的是哪一层：

| 层 | 位置 | 性质 |
|----|------|------|
| 领域数据 | `src/domain.ts` | `DEV_DOMAIN`：Skill 元数据清单（name / description / dir）与版本 |
| 人设 | `src/persona/LEADER.md` + `src/persona.ts`（Leader）/ `cordis.patch.yml` 的三段 preset prefix（Developer / Tester / Reviewer） | 角色边界、自检维度、报告格式、禁止项全住这里 |
| 插件行为 | `src/plugin.ts` | Skill 注册 / 原子回滚 / LIFO 反注册 / persona 生命周期 |
| Skill 加载 | `src/firmware.ts` | 读 `SKILL.md`、解析 frontmatter、构造 `SkillRegistration` |
| Skill 正文 | `skills/<name>/SKILL.md` | **唯一 Skill 源**，随包发布、只读 |
| 栈 skill | `skills/<stack>/SKILL.md`：`node-ts` / `react` / `react-ui` / `go` / `python` / `harmony-arkts` | 一个技术栈一份：检测信号、测试命令、通过口径、失败判据与评审要点同住一份正文；没有第二层 references |
| 装配 | `cordis.patch.yml` | 领域插件 + 4 个 preset + 顶层 `tool-subagent` 覆盖 |

**调度判断口径**（Leader 怎么组队）见 `src/persona/LEADER.md` 的「调度判断」（六问 + 默认保守 + 省略需论证）、
`skills/dev-dispatch-contract` 的「能力与代价 / 调度轨迹 / 规则准入」（能力目录、`DISPATCH=` 轨迹、防膨胀准入）、
`skills/dev-quality-gate` 的「不可让渡的不变量」与 §4（四种独立证据形态）；机检在 `tests/dispatch-tuning.spec.ts`（9 条）。
规则正文里不得写自省内容（判断准不准 / 偏差分类 / 下次调整 / 经验沉淀）——那是外部质量系统的事。

## 2. 命令表

在仓库根目录执行。所有命令都应在改动后重跑，不能只看历史结果。

| 命令 | 做什么 | 成功判据 |
|------|--------|----------|
| `pnpm install` | 安装 devDependencies（本包无运行时依赖） | 退出码 0，生成 `node_modules/` |
| `pnpm typecheck` | `tsc -p tsconfig.json --noEmit` | 退出码 0，无类型错误 |
| `pnpm test` | `vitest run`，10 个 spec 文件 | `Tests` 行无 `failed`、passed 数与改动前一致，退出码 0 |
| `pnpm compat` | `scripts/dsh-compat.sh`：tarball 安装 → `--dump-config` 组合 → 冷启动探针 | 每个目标三层全 `PASS`、退出码 0 |
| `pnpm build` | `clean` → `typecheck` → `tsc -p tsconfig.server.json` → `copy-assets.mjs` | 退出码 0，产出 `dist-server/index.js`、`dist-server/cordis.patch.yml` 与 `dist-server/persona/LEADER.md` |
| `pnpm verify:install` | 校验包内 18 个 `SKILL.md`（12 个通用技能 + 6 个栈 skill） | 18 行 `PASS`、退出码 0；有 `FAIL` 退出码 1；参数 / 环境错误退出码 2 |
| `npm pack --dry-run` | 检查发布内容 | 共 48 个文件，含 `skills/` 21 个文件、`cordis.patch.yml`、`dist-server/cordis.patch.yml`、`dist-server/persona/LEADER.md`、`scripts/verify-install.mjs`；不含 `templates/`、`src/`、`tests/`、`node_modules/` |

`pnpm test` 不带 `--passWithNoTests`：一个用例都没跑会直接失败，不会静默通过。

`pnpm verify:install` 默认检查**包内** `skills/`，未安装也能全 PASS；`--assets <dir>` 只用于手工核查
任意目录下的 `skills/` 布局，不作为默认路径，也不会自动推导 `$DSH_HOME`。

## 3. 目录职责

| 路径 | 职责 | 改动规则 |
|------|------|----------|
| `src/index.ts` | 包入口，re-export 插件三要素与 `DEV_DOMAIN` | 只做 re-export |
| `src/plugin.ts` | Cordis 插件：`name` / `inject` / `apply`；注册全部 Skill、depth 0 注入 persona | `name` / `inject` 必须与 `cordis.patch.yml` 逐项一致 |
| `src/domain.ts` | `DEV_DOMAIN`：Skill 元数据与 `version` | `version` 随领域契约变更递增，**不与 `package.json` 强制同步**（后者管发版）；`dir` 由 `import.meta.url` 推导，不手拼 |
| `src/assets-reviewer.ts` | preset 层插件：Reviewer 的技能面（引用式共用的 `dev-code-review` + 六个栈 skill + 环境） | 清单在 `src/assets.ts` 的 `REVIEWER_SKILLS`，与 `cordis.patch.yml` 的插件 id 一致 |
| `src/persona.ts` | 读 `src/persona/LEADER.md` 导出 `LEADER_PERSONA` | 只改文案（改 `.md`），不改导出名；正文以 `# Dev Leader` 开头 |
| `src/persona/LEADER.md` | Leader 全部行为规则正文原文 | 一整块 markdown，行尾 LF、不留尾部空行；构建时由 `copy-assets.mjs` 复制进 `dist-server/` |
| `src/firmware.ts` | `SKILL.md` 读取 / frontmatter 解析 / `buildFirmwareSkillRegistration` | 只解析 `name` / `description` / `whenToUse`；保持可单测、无副作用 |
| `skills/` | 只读 Skill：12 个通用技能 + 6 个栈 skill（栈 skill 自带「## 检测信号（什么时候读我）」首节） | **唯一 Skill 源**；不新增 `templates/`，不做种子同步；栈内容不再有第二层 references |
| `scripts/verify-install.mjs` | 18 项包内自检（每个 `SKILL.md` 一项） | `EXPECTED_SKILLS` 是检查清单真源，与 `src/domain.ts` 的 `DEV_DOMAIN.skills` 逐项一致 |
| `scripts/copy-assets.mjs` | 把 `cordis.patch.yml` 复制进 `dist-server/` | 不要再引入 `templates/` / seeds 逻辑 |
| `scripts/dsh-compat.sh` | 兼容性三层校验：安装准入 → patch 组合 → 冷启动探针 | 只读外部 dsh 版本，不改本仓库；临时目录用 `mktemp -d` 并清理 |
| `scripts/compat-probe.mjs` | 冷启动探针：断言 Skill 清单 / 4 preset / 默认 preset | 顶层不得有副作用（被 `tests/compat-probe.spec.ts` 导入）；清单与 `verify-install.mjs` 保持一致 |
| `scripts/dsh-versions.mjs` | 解析 npm `latest` / `next`，产出 CI matrix | 不判断版本是否满足范围，交给 dsh 安装准入 |
| `.github/workflows/dsh-compat.yml` | push/PR main + 每日巡检 + 手动触发的兼容性校验 | `latest` 阻塞、`next` 仅提示；定时/手动失败自动开 issue，恢复后自动关；改动需保持 `quality` / `compat` / `report` 三段 |
| `tests/` | domain / plugin / patch / firmware-registration / verify-install / compat-probe / reviewer-skill / review-gate / dispatch-tuning / knowledge-layering | 改契约或数量必须同步断言；`reviewer-skill.spec.ts` 只机检「引用不复制」与角色边界；`dispatch-tuning.spec.ts` 守调度判断的 9 条地板；`knowledge-layering.spec.ts` 守两层模型（人设层零按栈命令、每栈 skill 含本栈命令且不混栈、人设不给能力路由、段落级零重叠、persona 预算、人设不点名面外 Skill） |
| `cordis.patch.yml` | bundle patch：`dev-domain` + 4 个 preset + 顶层 `tool-subagent` | 改 preset / 默认值必须跑测试并装一次核对；两处 `allowedAgentPresets` 与两处 `agentPreset` 必须同时改 |

## 4. 硬规则（违反即返工）

1. **`skills/` 是唯一 Skill 源**：Skill 正文只放 `skills/<name>/SKILL.md`，不在 `src/` 内联，不新建
   `templates/`，不引入 seeds / bootstrap / 资产目录。
2. **frontmatter 只有三个字段**：`name` / `description` / `whenToUse`，且只能是**单行扁平标量**
   （可带成对引号）。正文不得残留 frontmatter；`name` 必须等于目录名。解析器只读这 3 个必填字段，
   额外字段（例如 `user-invocable`）会被静默忽略，因此禁止添加。
3. **Skill 只读注册**：Skill 由 `ctx.skills.register()` 在运行时注册，注册中途失败必须原子回滚，
   卸载按 LIFO 反注册。不得新增写盘、进化或资产落盘逻辑（`tests/plugin.spec.ts` 断言全程 0 次写盘）。
4. **零工具**：不得新增 `tools()` 实现或 `toolNames` 字段；需要能力就改 preset 组合。
5. **persona 只给 depth 0**：只注入根会话，同一 agent 幂等；子 agent 不继承 Leader 人设。
   `systemPrompt` 缺失时只 warn 降级，不阻断 Skill 注册。
6. **不改外部 core**：本包只依赖 dsh 标准服务（`skills` / `agents` / `systemPrompt`）；需要 core 改动时
   停下来上报，不要改其它仓库。
7. **兼容性声明只有一处**：`package.json` 的 `engines.dsh`。放宽/收缩范围前必须 `pnpm compat <版本>`
   实测通过，并同步 README 的兼容矩阵；不得为了让安装通过而直接改范围。
8. **项目落位**：所有项目落在 `<workspace>/projects/<repo>`（`<workspace>` = `pwd -P` 的真实 cwd，
   **不是** `DSH_HOME`）。新建用 `mkdir -p` + `git init`，克隆用
   `git clone <url> "<workspace>/projects/<repo>"`；既有本地仓库原地使用，不迁移、不复制。
   禁止在 workspace 根、`<workspace>/projects` 根、`$HOME`、`~/project`、`~/agents` 下直接
   `git init` / `git clone`；目标目录已存在且非空时先停下问，不覆盖。
   worktree 落 `<workspace>/projects/.worktrees/<repo>-<type>-<task>-<desc>`。
8. **`cordis.patch.yml` 卫生**：全文不得出现 `rsi-agent`，任何 preset 不得有 `complete` 字段；
   这些都由 `tests/patch.spec.ts` 直接断言。

### 4.1 任务 PR 不做产物约束

任务 PR 只承载「这条分支要合什么」，不承载「正文该长什么样」：

- 建法固定：`gh pr create --base feature/<项目号> --head task/<任务号> --title "<任务标题>" --body "Closes <任务号>"`；
  不追加状态参数，也不引入正文文件参数；
- 不加正文结构要求（不许规定小节名、层级或必填段），也不规定 PR 的 state 流转（建出来是什么状态、验收后由谁改成什么状态）——
  这是 OWNER 未授权的事项；要加，先改这条规则，不要先写实现；
- 回执四要素与 `DISPATCH=` 七字段是**会话回执**的产物（住 `cordis.patch.yml` 的 Developer prefix），不是 PR 正文的契约；
- 项目收口 PR（base = `main`）自己的正文清单不受本条限制，见 `skills/dev-worktree-git/SKILL.md` 第七节。

### 4.2 能力指令残留的口径（指令句算，知识句与治理句不算）

判据一句话：**告诉子 agent「该判栈 / 该加载哪份栈 skill」的指令句算残留；讲「栈 skill 里有什么、判据住哪一节」的
知识句、以及规定「文档 / 契约该怎么写」的治理句不算。** 按句子功能认，不按关键词认——同一个词出现在三类句子里，
结论不同。

| 类别 | 长什么样 | 算不算残留 |
|------|----------|------------|
| 指令句 | 对子 agent 下要求：由它自己判栈并加载对应栈 skill、给子 agent 派能力路由字段、在卡片里写「先加载哪份栈 skill」 | **算**，人设 / prefix / 卡片 / 技能正文一律不写 |
| 知识句 | 陈述事实：各栈 skill 的判据依据住在「## 检测信号（什么时候读我）」首节；某份 skill 覆盖哪个栈 | 不算，删了反而让读者无处可查 |
| 治理句 | 规定文档 / 契约怎么写、哪里不许写：人设不给能力路由、Skill 正文不写路由字段 | 不算，它约束的是文档作者，不是子 agent 的能力 |

逐行白名单（**只覆盖 `AGENTS.md`，且不许整文件豁免**）：本文件里含「判栈」的治理句与知识句逐条登记如下；
新增的含「判栈」行必须先进这张表并写清「为什么不算」，没有登记的新行一律按残留处理（先删或先补登记，再提交）。
按句子登记而不是按行号：行号会随编辑漂移，句子不会。

| # | 命中句（`AGENTS.md` 片段） | 为什么不算残留 |
|---|---------------------------|----------------|
| 1 | 「人设里不写能力路由（不写判栈依据、不点名栈 skill 的加载——那是子 agent 按仓库根清单文件自办的事）」 | 治理句：规定的是人设 / prefix 的写法，不是给子 agent 下指令 |
| 2 | 「指纹表（判栈依据只住该栈 skill 的 `## 检测信号（什么时候读我）` 节」 | 知识句：声明判据的住所（哪一节），供人检索 |
| 3 | 「`cordis.patch.yml` 的三段 preset prefix 与 persona 都不写判栈依据」 | 治理句：点名不许写的位置，属反向约束 |
| 4 | 「`## 检测信号（什么时候读我）`，把本栈的判栈依据写在里面」 | 知识句：说明栈 skill 首节承载什么内容 |
| 5 | 「按栈命令只在 `skills/<stack>/SKILL.md`，判栈依据住栈 skill 的「检测信号」节」 | 知识句：内容归属声明（命令住哪、依据住哪） |
| 6 | 「不写命令正文，也不写能力路由字段（判栈由子 agent 按仓库根清单文件自办）」 | 治理句的理由半句：对象是 Skill 作者，删掉它这句约束就没有理由 |
| 7 | 「由它自己判栈并加载对应栈 skill」（上表「指令句」行的反例引用） | 反例引用：标明这是**已删掉**的写法（原句住 `src/persona/LEADER.md`，本卡已删），不是要求 |

口径的边界：本节的口径句、类别定义与上面这张表本身含这个词，是因为它们在定义 / 登记这个词——属「登记自身」，
不重复登记（继续登记会无限自引）；本节之外任何一处新增的含「判栈」行都在登记范围内，正文、表格与代码注释一视同仁。

## 5. 改哪里怎么改

### 配方 A：改一个 Skill 的正文

1. 直接改 `skills/<name>/SKILL.md`（真源只有这一份）；
2. 保持 frontmatter 三字段、`name` = 目录名；
3. 栈 skill 的「## 检测信号（什么时候读我）」必须是首节，且命令指纹留在本栈 skill 里（不混栈）；
4. `pnpm test`（`tests/domain.spec.ts` 校验 frontmatter 与目录集合，`tests/knowledge-layering.spec.ts` 校验「每栈 skill 含本栈命令」）。

### 配方 B：改一个栈 skill 的按栈内容

1. 直接改 `skills/<stack>/SKILL.md`（测试命令 → 「测试」「通过口径」「失败判据」节；评审关注点 → 「评审要点」节）；
2. 命令指纹变了就同步 `tests/knowledge-layering.spec.ts` 的 `STACK_FINGERPRINTS`（`own` 与 `foreign` 两侧都要核）；
3. 人设里不写能力路由（不写判栈依据、不点名栈 skill 的加载——那是子 agent 按仓库根清单文件自办的事），**不许**把命令正文搬进 `cordis.patch.yml` 的 prefix；
4. `pnpm typecheck && pnpm test && pnpm verify:install`。

### 配方 C：新增一个 Skill

先分清是哪一类——**角色内容不许做成 Skill**（角色住 persona），只有「跨角色复用的方法/规程」或「一个新的技术栈」才建 Skill：

1. 新建 `skills/<new-name>/SKILL.md`（frontmatter 三字段，`name` = 目录名；栈 skill 的首节必须是「## 检测信号（什么时候读我）」）；
2. 在 `src/domain.ts` 的 `DEV_DOMAIN.skills` 增加 `skill('<new-name>', '<description>')`；
3. 同步 `scripts/verify-install.mjs` 的 `EXPECTED_SKILLS`（检查项数 = 该清单长度）与 `scripts/compat-probe.mjs` 的同名清单；
4. 决定它进哪几个 preset：`src/assets.ts` 的 `LEADER_SKILLS` / `DEVELOPER_SKILLS` / `TESTER_SKILLS` / `REVIEWER_SKILLS`
   （栈 skill 属于 `STACK_SKILLS`，三个子 agent 全拿，Leader 不拿；非栈技能按角色要不要看见挂，
   例如 `dev-quality-gate` 同时挂 Leader / Developer / Tester——通用测试原则住在那份正文里）；
5. 同步测试断言：`tests/domain.spec.ts` 的名单与数量、`tests/verify-install.spec.ts` 的 `toHaveLength(18)` / `toBe(18)`、
   `tests/knowledge-layering.spec.ts` 的 `STACK_SKILLS` 与指纹表（判栈依据只住该栈 skill 的
   `## 检测信号（什么时候读我）` 节：`cordis.patch.yml` 的三段 preset prefix 与 persona 都不写判栈依据，
   人设层不给能力路由）；
6. 同步 README 的 Skill 表、目录树与自检条数；
7. `pnpm typecheck && pnpm test && pnpm build && pnpm verify:install`。

### 配方 D：改 preset / 默认 preset

1. 改 `cordis.patch.yml`；
2. `pnpm test`（`tests/patch.spec.ts` 校验：4 个 preset 的 id（leader / developer / tester / reviewer）；`dev-leader` 挂 subagent 控制面但不挂
   persona；`agent-preset-registry.default` = `dev-leader`；**两处** `tool-subagent.agentPreset` =
   `dev-tester`（兜底不变）；两处 `allowedAgentPresets` 都含 `dev-reviewer` 且不含 `dev-leader`；
   `agentPreset` ∈ `allowedAgentPresets`；`maxDepth: 1`；不得出现 `complete`）；
3. 用临时 profile 安装一次，`dsh --profile <p> --dump-config` 核对组合树（应出现 4 个 `preset-dev-*`）；
4. 同步 README 的「4 个 preset」小节。

## 6. Skill 写作规范

每个 Skill 至少要包含：

1. `## 触发条件`：什么情况下必须读它（`whenToUse` 与它同义，可二者取一）；栈 skill 的首节固定是
   `## 检测信号（什么时候读我）`，把本栈的判栈依据写在里面；
2. 流程或细则节：**流程与角色边界由 persona 承载**（Leader 看 `LEADER_PERSONA`，子 agent 看各自 preset persona），
   Skill 只写跨角色复用的方法、判据与证据格式；**按栈命令只在 `skills/<stack>/SKILL.md`，判栈依据住栈 skill 的「检测信号」节；persona 只写派哪些角色、加载哪些面内 Skill**
   —— 不写命令正文，也不写能力路由字段（判栈由子 agent 按仓库根清单文件自办）。

`## 禁止项` / `## 检查清单` 按 Skill 类型取舍：规则型 Skill（派发契约、质量闸门、角色细则、复盘）
必须写；操作型 Skill（`dev-environment`）除「禁止项」「检查清单」外还可用「常见故障与处置」等小节补充判据，不强制凑标题。

写作要求：

- 写**具体命令的路径**、阈值、字段名（**按栈**命令正文在 `skills/<stack>/SKILL.md`，通用技能里不复制它们），
  禁止「注意质量」「符合规范」「按最佳实践」这类无法判定的抽象话；
- 引用栈 skill 时必须能落到真实文件（`skills/<stack>/SKILL.md` 必须存在）；
- 阈值用表格或列表给出数值，不用「小 / 大 / 简单」描述；
- 角色边界写清楚「做什么 / 不做什么」，不要让子 agent 自行推断；
- 中文正文，结论先行，不写营销文案。

## 7. 提交规范

- 使用 Conventional Commits：`<type>(<scope>): <描述>`，`type` ∈ `feat|fix|docs|test|chore`；
- 一次逻辑改动一个 commit（Skill 正文与声明 / 自检清单属于同一个逻辑改动）；
- 提交前 `git status --short` 与 `git diff --stat`：只应有预期文件；
- 不提交 `node_modules/`、`dist/`、`dist-server/`、日志、临时文件；
- 不 push、不改主线分支、不改其它仓库；需要推送时由 Leader 明确授权。

## 8. 常见坑

1. **Skill 不会自动加载**：栈由子 agent 按仓库根清单文件自判并加载对应栈 skill（Developer / Tester
   另加载 `dev-environment`），卡片只写「要看到什么」与证据要求，不写能力加载指令。只写「按规范执行」等于没有约束。
2. **`link:` 安装不会替你 build**：profile 的 `main` 指向 `dist-server/index.js`，改完源码必须
   `pnpm build`，否则加载的还是旧产物。
3. **`pnpm test` 的判据是用例数**：成功看 `Tests` 行的 passed 数与改动前一致、无 `failed`，不要只贴退出码；无 `--passWithNoTests` 后
   空跑会失败，但用例被误删仍可能「少而绿」，改动测试时要核对数量。
4. **`$DSH_HOME` 与 workspace 别混**：`verify:install` 只认包内 `skills/`（或显式 `--assets`），
   不会去读 `$DSH_HOME` 下的旧资产目录。
5. **linked worktree + 默认 `workspace-write` 沙箱**：worktree 的 `.git` 在主仓库、位于工作区之外时，
   `git switch -c` / `git commit` / `git worktree add` 可能报 `Operation not permitted`。开工前先跑
   `dev-worktree-git` 的写权限预检；`GIT_WRITE_BLOCKED` 时不要反复重试或提权，改用
   `delivery_mode=workspace`（当前工作区 + `git diff` 交付）。

## 9. 交付前检查清单

- [ ] `pnpm typecheck` → exit 0
- [ ] `pnpm test` → exit 0，且 `Tests` 行无 `failed`、passed 数与改动前一致（以真实输出为准）
- [ ] `pnpm build` → exit 0，`dist-server/index.js`、`dist-server/cordis.patch.yml` 与 `dist-server/persona/LEADER.md` 存在
- [ ] `pnpm verify:install` → 18/18 PASS、exit 0
- [ ] `npm pack --dry-run` → 清单符合第 2 节断言，无 `templates/` / `src/` / `tests/`
- [ ] 涉及项目路径时：项目在 `<workspace>/projects/<repo>`，worktree 在 `<workspace>/projects/.worktrees/` 下
- [ ] 改过 Skill 清单 / 栈 skill 时：`src/domain.ts`、`verify-install.mjs` 与 `compat-probe.mjs` 清单、测试断言、README 已同步
- [ ] 派发卡内不写按栈命令（本仓库没有卡片语料，机检只能扫文档、属空转，因此这条由人守，不默认它成立）
- [ ] `git diff --stat` 无越界改动、无临时文件、无构建产物
- [ ] 文档与实现一致：README / AGENTS.md 里引用的路径与命令都真实存在
- [ ] 未 push、未改其它仓库
- [ ] 交付汇报含：分支 + commit、命令与退出码、未覆盖项与残余风险

## 10. 文档维护规则

以下任一变化，必须在**同一个 commit** 里同步 `README.md` 与 `AGENTS.md`：

- 默认 preset 或 preset 的工具面；
- `package.json` 的脚本 / 版本 / `files`；
- Skill **清单**变化（清单真源是 `src/domain.ts` 与 `scripts/verify-install.mjs`）：
  同步测试断言与自检脚本；**文档不写 Skill 的描述性数量**；
  **判据性数字不写死：用例数按「`Tests` 行 passed 数与改动前一致」表述，自检项数按真实输出回填**；
- 插件行为（Skill 注册、persona 注入、降级语义）；
- 安装方式或 `DSH_HOME` 路径约定。

只改代码不改文档 = 交付不完整；文档里出现未验证的命令或路径 = 直接返工。
