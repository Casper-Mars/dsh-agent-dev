/**
 * 人设层「能力路由」指纹表——`tests/knowledge-layering.spec.ts` 与 `tests/patch.spec.ts`
 * 反向断言的唯一口径。
 *
 * 为什么要一张表：两份 spec 各写半张（一份只查字段、另一份只查栈名）时，删文本会走到
 * 「一份绿、另一份红」的不等宽状态，人只能靠肉眼记住两份的差集。这里一张表 + 一套匹配语义，
 * 两份 spec 只负责挑被检查的文本。
 *
 * 按用途拆成两组导出，别混用：
 * - `PERSONA_ROUTING_FINGERPRINTS`：字段 + 短语 + 六个栈名（`knowledge-layering` §3 与 `patch.spec`
 *   用它查三段 preset prefix——prefix 里的判栈清单本来就点名栈名）；
 * - `LEADER_MD_FORBIDDEN_FINGERPRINTS`：字段 + 「按栈加载」（`knowledge-layering` §3.1 用它查
 *   `src/persona/LEADER.md`）。`LEADER.md` 里的「栈 skill」字样与栈名是 Leader 自己的派发口径与检查清单
 *   （例如「未预加载栈 skill（node-ts / react / …）」这一条），不在本卡也不在删文本卡的删除范围内，
 *   因此不纳入——纳入会把它钉成永远解除不掉的红。
 *
 * 三类指纹：
 * - 字段：`STACK=` / `SKILL=` / `DETECT=` / `SKILL_TOOL=`（#26 撤除的四个锚点），
 *   外加 `REF=`（#19 撤除的旧字段，继续钉住不许回来）；
 * - 短语：`按栈加载` / `栈 skill`；
 * - 栈名：六个栈 skill 名，按词边界匹配，避开 goal / ongoing / algorithm / go.mod 这类裸子串误报。
 *
 * 刻意不放进来的：不带等号的字段写法（如 `STACK` / `SKILL` / `DETECT` 连写的那种表述）——
 * 那属于后续「全仓反向机检」卡的范围，本卡加进来只会多出一批当下没人负责删的红点。
 */

export type RoutingFingerprintKind = '字段' | '短语' | '栈名'

export type RoutingFingerprint = {
  kind: RoutingFingerprintKind
  value: string
  /** 命中判定：字段 / 短语走子串，栈名走词边界（理由见 stackNamePattern）。 */
  hit: (text: string) => boolean
}

export const ROUTING_FIELDS = ['STACK=', 'SKILL=', 'DETECT=', 'SKILL_TOOL=', 'REF='] as const
export const ROUTING_PHRASES = ['按栈加载', '栈 skill'] as const
export const ROUTING_STACK_NAMES = ['node-ts', 'react', 'react-ui', 'go', 'python', 'harmony-arkts'] as const

/**
 * 栈名的词边界正则。两侧不对称，是有意的：
 *
 * - 左边界 `(?<![\w.-])`：左边紧邻字母 / 数字 / 下划线 / 连字符 / 点时不算点名（挡 `algorithm`、
 *   `ongoing`、`value.react`）；
 * - 右边界 `(?![\w-])`：只挡字母 / 数字 / 下划线 / 连字符，**不吃** `.`——句末句点与扩展名是常见写法，
 *   `go.`、`react.js`、`node-ts.` 都是真点名，必须判得出来；
 * - 唯一给 `.` 的例外是 `go` + `.mod`：`go.mod` 是文件名不是栈名，额外用 `(?!\.mod)` 排除；
 * - `/`、反引号、空格算边界：`skills/node-ts/SKILL.md` 里的 `node-ts` 必须判得出来。
 *
 * 对照用例见 `tests/patch.spec.ts` 的「栈名按词边界匹配」一条（miss = goal / ongoing / algorithm /
 * go.mod / python3.12；hit = go. / react.js / node-ts. / skills/node-ts/SKILL.md）。
 */
export function stackNamePattern(name: string): RegExp {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const rightBoundary = name === 'go' ? '(?!\\.mod)(?![\\w-])' : '(?![\\w-])'
  return new RegExp(`(?<![\\w.-])${escaped}${rightBoundary}`)
}

const fieldFingerprints: readonly RoutingFingerprint[] = ROUTING_FIELDS.map((value) => ({
  kind: '字段',
  value,
  hit: (text: string) => text.includes(value),
}))

const phraseFingerprints: readonly RoutingFingerprint[] = ROUTING_PHRASES.map((value) => ({
  kind: '短语',
  value,
  hit: (text: string) => text.includes(value),
}))

const stackNameFingerprints: readonly RoutingFingerprint[] = ROUTING_STACK_NAMES.map((value) => ({
  kind: '栈名',
  value,
  hit: (text: string) => stackNamePattern(value).test(text),
}))

/** 三段 preset prefix 用：字段 + 短语 + 六个栈名。 */
export const PERSONA_ROUTING_FINGERPRINTS: readonly RoutingFingerprint[] = [
  ...fieldFingerprints,
  ...phraseFingerprints,
  ...stackNameFingerprints,
]

/**
 * `src/persona/LEADER.md` 用：只禁字段类 + 「按栈加载」。
 *
 * 不纳入「栈 skill」与六个栈名：那是 Leader 自己的派发口径与检查清单（见文件头），删文本卡不删它们。
 */
export const LEADER_MD_FORBIDDEN_FINGERPRINTS: readonly RoutingFingerprint[] = [
  ...fieldFingerprints,
  ...phraseFingerprints.filter((fingerprint) => fingerprint.value === '按栈加载'),
]

/**
 * `LEADER_MD_FORBIDDEN_FINGERPRINTS` 的期望值集，**独立写出**而不是从上面几个数组派生：
 * 派生出来的期望值会跟着被削的数组一起缩水，守卫就空转了（例如把「按栈加载」从短语组删掉，
 * 只剩「栈 skill」时，派生期望值同样不含它，`LEADER.md` 的该条断言从此失明）。
 */
export const LEADER_MD_EXPECTED_VALUES = [
  'STACK=',
  'SKILL=',
  'DETECT=',
  'SKILL_TOOL=',
  'REF=',
  '按栈加载',
] as const

/**
 * 指纹表自身的防空转：某一整类指纹缺失时，对应的反向断言会静默失明（例如栈名类被删光，
 * 「不点名栈 skill」就永远为真）。返回缺的类别名，空数组 = 期望的类别都在。
 *
 * `expected` 显式传：两组表覆盖的类别不同（LEADER.md 组没有栈名类，不该被判「缺类」）。
 */
export function missingFingerprintKinds(
  fingerprints: readonly RoutingFingerprint[],
  expected: readonly RoutingFingerprintKind[] = ['字段', '短语', '栈名'],
): RoutingFingerprintKind[] {
  return expected.filter((kind) => !fingerprints.some((fingerprint) => fingerprint.kind === kind))
}
