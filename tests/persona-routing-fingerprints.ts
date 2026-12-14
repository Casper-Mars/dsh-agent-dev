/**
 * 人设层「能力路由」指纹表——`tests/knowledge-layering.spec.ts` 与 `tests/patch.spec.ts`
 * 反向断言的唯一口径。
 *
 * 为什么要一张表：两份 spec 各写半张（一份只查字段、另一份只查栈名）时，删文本会走到
 * 「一份绿、另一份红」的不等宽状态，人只能靠肉眼记住两份的差集。这里一张表 + 一套匹配语义，
 * 两份 spec 只负责挑被检查的文本。
 *
 * 三类指纹：
 * - 字段：`STACK=` / `SKILL=` / `DETECT=` / `SKILL_TOOL=`（#26 撤除的四个锚点），
 *   外加 `REF=`（#19 撤除的旧字段，继续钉住不许回来）；
 * - 短语：`按栈加载` / `栈 skill`；
 * - 栈名：六个栈 skill 名，按词边界匹配，避开 goal / ongoing / algorithm / go.mod 这类裸子串误报。
 *
 * 刻意不放进来的：`三锚点` 这个词，以及 `STACK/SKILL/DETECT` 这种不带 `=` 的写法——它们属于
 * 后续「全仓反向机检」卡的范围，本卡加进来只会多出一批当下没人负责删的红点。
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
 * 栈名的词边界正则：左右都不许紧邻字母 / 数字 / 下划线 / 连字符 / 点。
 *
 * 与 `knowledge-layering.spec.ts` §6 的 `mentions()` 同口径（`(?<![\w-])name(?![\w-])`），
 * 额外把 `.` 算进边界——否则 `go.mod` 会被误判成「点名了 go 栈」。
 * `/`、反引号、空格仍算边界：`skills/node-ts/SKILL.md` 里的 `node-ts` 是真点名，必须判得出来。
 */
export function stackNamePattern(name: string): RegExp {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`(?<![\\w.-])${escaped}(?![\\w.-])`)
}

export const ROUTING_FINGERPRINTS: readonly RoutingFingerprint[] = [
  ...ROUTING_FIELDS.map((value) => ({
    kind: '字段' as const,
    value,
    hit: (text: string) => text.includes(value),
  })),
  ...ROUTING_PHRASES.map((value) => ({
    kind: '短语' as const,
    value,
    hit: (text: string) => text.includes(value),
  })),
  ...ROUTING_STACK_NAMES.map((value) => ({
    kind: '栈名' as const,
    value,
    hit: (text: string) => stackNamePattern(value).test(text),
  })),
]

/**
 * 指纹表自身的防空转：某一整类指纹缺失时，对应的反向断言会静默失明（例如栈名类被删光，
 * 「不点名栈 skill」就永远为真）。返回缺的类别名，空数组 = 三类都在。
 */
export function missingFingerprintKinds(): RoutingFingerprintKind[] {
  const kinds: RoutingFingerprintKind[] = ['字段', '短语', '栈名']
  return kinds.filter((kind) => !ROUTING_FINGERPRINTS.some((fingerprint) => fingerprint.kind === kind))
}
