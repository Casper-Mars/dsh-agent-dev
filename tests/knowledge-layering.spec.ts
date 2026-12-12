/**
 * 分层去重的机检护栏（6 条）。
 *
 * 判据一句话：同一份正文在仓库里只有一处——按栈命令住 `references/<stack>.md`，
 * 角色层只留路由与判据，人设只留调度。六条断言把这条判据钉住，不靠人工肉眼：
 *
 * 1. 角色层零按栈命令（正文里不再出现任何栈的命令指纹）；
 * 2. 角色层必须给路由（两份角色 Skill + 三段 persona prefix 都要指向 references 与各自策略）；
 * 3. 段落级零重叠（挡「删了命令，把 ref 正文整段抄回来」）；
 * 4. 正文引用的 ref 必须真实存在；
 * 5. persona 预算（三段 prefix 与 LEADER.md 不膨胀）；
 * 6. 人设不点名面外 Skill（Leader 不加载的技能，出现时必须说明是派发出去）。
 *
 * 口径说明：第 2 条里 Reviewer 段锚 `dev-review-strategy` 而非 `dev-test-strategy`——
 * Reviewer 不加载测试策略（`src/assets.ts` 的 `REVIEWER_SKILLS` 没有 `dev-test-strategy`），
 * 锚自己的策略技能才是它真实的加载面。
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import { LEADER_SKILLS } from '../src/assets'
import { DEV_DOMAIN } from '../src/domain'

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url))
const SKILLS_ROOT = path.join(REPO_ROOT, 'skills')
const PATCH_FILE = path.join(REPO_ROOT, 'cordis.patch.yml')
const LEADER_FILE = path.join(REPO_ROOT, 'src/persona/LEADER.md')

/** 读取某个 Skill 的模型可见正文（剥离 frontmatter）。 */
function readSkillBody(name: string): string {
  const raw = readFileSync(path.join(SKILLS_ROOT, name, 'SKILL.md'), 'utf8')
  return raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
}

/** 角色层：这两份只许给路由与判据，不许复述按栈命令。 */
const ROLE_SKILLS = ['dev-role-developer', 'dev-role-tester'] as const

/** 正文都要被机检的 6 份 Skill（角色层 2 + 策略层 2 + 门禁/UI 各 1）。 */
const CHECKED_SKILLS = [
  'dev-role-developer',
  'dev-role-tester',
  'dev-test-strategy',
  'dev-review-strategy',
  'dev-quality-gate',
  'dev-ui-verify',
] as const

/** 两组栈路由参考（各自的 references/ 目录不同、用途不同）。 */
const STRATEGY_SKILLS = ['dev-test-strategy', 'dev-review-strategy'] as const

/**
 * 按栈命令指纹 → 它该住的那份 ref：五套栈各取一条只在 ref 里该出现的命令。
 *
 * 带 ref 字段是为了防空转：先逐条证明指纹确实住在对应 ref 里，再断言角色层没有；
 * 某条指纹从 ref 里消失时本断言立刻变红，而不是静默失去判别力。
 */
const STACK_COMMAND_FINGERPRINTS = [
  { fingerprint: 'pnpm install --frozen-lockfile', ref: 'node-ts.md' },
  { fingerprint: 'go test ./...', ref: 'go.md' },
  { fingerprint: 'uv run pytest', ref: 'python.md' },
  { fingerprint: 'ohpm install', ref: 'harmony-arkts.md' },
  { fingerprint: 'hvigorw assembleHap', ref: 'harmony-arkts.md' },
] as const

/** 按空行切段后，长度 ≥ 40 字的段落（与 tests/reviewer-skill.spec.ts 同口径）。 */
function paragraphsOf(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter((block) => block.length >= 40)
}

/** 递归收集 YAML 里所有 `prefix` 文本（人设前缀就写在这三个字段上）。 */
function collectPrefixes(node: unknown, out: string[] = []): string[] {
  if (Array.isArray(node)) {
    for (const item of node) collectPrefixes(item, out)
    return out
  }
  if (node !== null && typeof node === 'object') {
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      if (key === 'prefix' && typeof value === 'string') out.push(value)
      else collectPrefixes(value, out)
    }
  }
  return out
}

/** 三段 persona prefix（Developer / Tester / Reviewer），按首句的称呼定位。 */
const PERSONA_PREFIXES = collectPrefixes(parse(readFileSync(PATCH_FILE, 'utf8')) as unknown)

function prefixOf(side: 'Developer' | 'Tester' | 'Reviewer'): string {
  const hits = PERSONA_PREFIXES.filter((prefix) => prefix.includes(`你是 ${side} 子 agent`))
  expect(hits, `cordis.patch.yml 里找不到 ${side} 的 persona prefix`).toHaveLength(1)
  return hits[0] as string
}

/** 三段 prefix 各自该锚的策略技能：侧面不同，锚也不同。 */
const PREFIX_ANCHORS = [
  { side: 'Developer', anchor: 'dev-test-strategy' },
  { side: 'Tester', anchor: 'dev-test-strategy' },
  { side: 'Reviewer', anchor: 'dev-review-strategy' },
] as const

/** 两组 references/ 下的全部段落（重叠判定的对照集）。 */
function referenceParagraphs(): string[] {
  const blocks: string[] = []
  for (const skill of STRATEGY_SKILLS) {
    const dir = path.join(SKILLS_ROOT, skill, 'references')
    const files = readdirSync(dir).filter((name) => name.endsWith('.md'))
    expect(files.length, `${skill}/references 是空的`).toBeGreaterThan(0)
    for (const file of files) blocks.push(...paragraphsOf(readFileSync(path.join(dir, file), 'utf8')))
  }
  return blocks
}

/** 判定函数单独抽出来：防空转要用它证明「真抄了能判出来」。 */
function overlappingParagraphs(body: string, source: ReadonlySet<string>): string[] {
  return paragraphsOf(body).filter((block) => source.has(block))
}

describe('1. 角色层零按栈命令', () => {
  it('两份角色 Skill 正文里没有五套栈的命令指纹', () => {
    // 防空转：五条指纹逐条证明住在各自的 ref 里（少一条就变红，而不是空转）。
    for (const { fingerprint, ref } of STACK_COMMAND_FINGERPRINTS) {
      const markdown = readFileSync(path.join(SKILLS_ROOT, 'dev-test-strategy', 'references', ref), 'utf8')
      expect(markdown, `references/${ref} 里找不到指纹「${fingerprint}」`).toContain(fingerprint)
    }

    const hits: string[] = []
    for (const name of ROLE_SKILLS) {
      const body = readSkillBody(name)
      for (const { fingerprint } of STACK_COMMAND_FINGERPRINTS) {
        if (body.includes(fingerprint)) hits.push(`${name} → ${fingerprint}`)
      }
    }
    expect(hits, `角色层仍在复述按栈命令：${hits.join(' | ')}`).toEqual([])
  })
})

describe('2. 角色层必须给路由', () => {
  it('两份角色 Skill 与三段 persona prefix 都指向 references 与自己的策略技能', () => {
    // 防空转：先证明路由声明本身是仓库里的既有契约（三锚点写在派发契约里）。
    const contract = readSkillBody('dev-dispatch-contract')
    for (const field of ['STACK=', 'REF=', 'DETECT=']) expect(contract).toContain(field)

    for (const name of ROLE_SKILLS) {
      const body = readSkillBody(name)
      expect(body, `${name} 丢了 references/<stack>.md 路由句`).toContain('references/<stack>.md')
      expect(body, `${name} 丢了 dev-test-strategy 路由`).toContain('dev-test-strategy')
    }

    for (const { side, anchor } of PREFIX_ANCHORS) {
      const prefix = prefixOf(side)
      expect(prefix, `${side} prefix 为空`).not.toBe('')
      expect(prefix, `${side} prefix 没有 references/<stack>.md`).toContain('references/<stack>.md')
      expect(prefix, `${side} prefix 没有锚 ${anchor}`).toContain(anchor)
    }
  })
})

describe('3. 段落级零重叠', () => {
  it('角色层正文与两组 references 正文没有整段重复', () => {
    const source = new Set(referenceParagraphs())
    expect(source.size, 'references 段落对照集为空').toBeGreaterThan(0)

    // 防空转：把一段 ref 正文拼进内存字符串，判定函数必须判出来（不落盘）。
    const probe = [...source][0] as string
    const doctored = `这段是无关正文。\n\n${probe}\n`
    expect(overlappingParagraphs(doctored, source)).toEqual([probe])

    for (const name of ROLE_SKILLS) {
      const overlap = overlappingParagraphs(readSkillBody(name), source)
      expect(overlap, `${name} 与 references 有整段重叠：${overlap.join(' | ')}`).toEqual([])
    }
  })
})

describe('4. 正文引用的 ref 必须存在', () => {
  it('6 份正文里每个具体 references/<name>.md 都能落到真实文件', () => {
    // 裸路径按引用者自己的目录解析；带层名前缀的（skills/<skill>/references/x.md）按该技能目录解析。
    const bareRef = /(?<![\w/.-])references\/([A-Za-z0-9<>._-]+\.md)/g
    const qualifiedRef = /([a-z][a-z0-9-]+)\/references\/([A-Za-z0-9<>._-]+\.md)/g
    const isPlaceholder = (name: string): boolean => /[<>]/.test(name) || /^(xxx|stack)\.md$/.test(name)

    const concrete: string[] = []
    const dangling: string[] = []

    for (const skill of CHECKED_SKILLS) {
      const body = readSkillBody(skill)
      const check = (owner: string, name: string): void => {
        const target = path.join(SKILLS_ROOT, owner, 'references', name)
        concrete.push(`${owner}/references/${name}`)
        if (!existsSync(target)) dangling.push(`${skill} → ${owner}/references/${name}`)
      }

      for (const match of body.matchAll(bareRef)) {
        const name = match[1] as string
        if (!isPlaceholder(name)) check(skill, name)
      }
      for (const match of body.matchAll(qualifiedRef)) {
        const owner = match[1] as string
        const name = match[2] as string
        if (!isPlaceholder(name)) check(owner, name)
      }
    }

    expect(dangling, `引用了不存在的 ref：${dangling.join(' | ')}`).toEqual([])
    // 防空集：正文里必须真有具体 ref 路径（占位符不算）。
    expect(concrete.length, '没有从正文里抽到任何具体 references 路径').toBeGreaterThanOrEqual(5)
  })
})

describe('5. persona 预算', () => {
  it('三段 prefix 各 ≤90 行 / ≤4000 字符，LEADER.md ≤64 KB', () => {
    for (const { side } of PREFIX_ANCHORS) {
      const prefix = prefixOf(side)
      // 防空转：空 prefix 会让行数 / 字符数断言毫无意义。
      expect(prefix.trim().length, `${side} prefix 为空`).toBeGreaterThan(0)
      const lineCount = prefix.replace(/\n$/, '').split('\n').length
      expect(lineCount, `${side} prefix 有 ${lineCount} 行`).toBeLessThanOrEqual(90)
      expect(prefix.length, `${side} prefix 有 ${prefix.length} 字符`).toBeLessThanOrEqual(4000)
    }

    const persona = readFileSync(LEADER_FILE, 'utf8')
    expect(persona.trim().length, 'LEADER.md 为空').toBeGreaterThan(0)
    expect(Buffer.byteLength(persona, 'utf8')).toBeLessThanOrEqual(64 * 1024)
  })
})

describe('6. 人设不点名面外 Skill', () => {
  it('LEADER.md 里出现的 Skill 名都在 LEADER_SKILLS，或所在段落写清了是派发出去', () => {
    const persona = readFileSync(LEADER_FILE, 'utf8')
    const skillNames = DEV_DOMAIN.skills.map((skill) => skill.name)
    const paragraphs = persona.split(/\n\s*\n/)
    const mentions = (paragraph: string, name: string): boolean =>
      new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(paragraph)

    // 防空转：面内技能名至少命中一个，否则说明扫描面（段落 / 名字表）根本没接上。
    const leaderSkills: readonly string[] = LEADER_SKILLS
    const inScope = skillNames.filter((name) => leaderSkills.includes(name))
    const hit = inScope.filter((name) => paragraphs.some((paragraph) => mentions(paragraph, name)))
    expect(hit.length, 'LEADER.md 一个面内 Skill 名都没命中').toBeGreaterThan(0)

    const violations: string[] = []
    for (const paragraph of paragraphs) {
      for (const name of skillNames) {
        if (!mentions(paragraph, name)) continue
        if (leaderSkills.includes(name)) continue
        if (/派发|卡片|子 agent/.test(paragraph)) continue
        violations.push(`${name} → ${paragraph.slice(0, 40).replace(/\n/g, ' ')}`)
      }
    }
    expect(violations, `人设点名了面外 Skill 又没说是派发：${violations.join(' | ')}`).toEqual([])
  })
})
