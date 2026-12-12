/**
 * `dev` 领域数据（`src/domain.ts` + `src/persona.ts`）的纯逻辑契约。
 *
 * 两层模型下的声明侧断言：Skill 名称集合、frontmatter 一致性、六个栈 skill 的
 * 「检测信号」首节、Leader 人设。角色不再有 skill，栈不再有第二层 references。
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { DEV_DOMAIN } from '../src/domain'
import { parseFirmwareSkillMarkdown } from '../src/firmware'
import { LEADER_PERSONA } from '../src/persona'

/** 包根：源码态 `tests/` 的上一级。 */
const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url))
const SKILLS_ROOT = path.join(REPO_ROOT, 'skills')

/** 期望的 18 个 Skill（顺序与 `DEV_DOMAIN.skills` 的稳定声明顺序一致）。 */
const EXPECTED_SKILL_NAMES = [
  'dev-environment',
  'dev-dispatch-contract',
  'dev-quality-gate',
  'dev-worktree-git',
  'dev-implementation-plan',
  'dev-code-review',
  'dev-systematic-debugging',
  'dev-release',
  'dev-observability',
  'dev-ui-verify',
  'dev-ui-review',
  'dev-retro',
  'node-ts',
  'react',
  'react-ui',
  'go',
  'python',
  'harmony-arkts',
]

/**
 * 六个栈 skill：一个技术栈一份，测试命令与评审要点合并在同一份正文里。
 *
 * 它们与 12 个通用技能的区别只是「名字是栈名」，所以既要进 Skill 清单，也要被
 * 单独的「检测信号」首节断言覆盖。
 */
const STACK_SKILLS = ['node-ts', 'react', 'react-ui', 'go', 'python', 'harmony-arkts'] as const

/** 已删除的旧结构：角色 skill 与两份策略 skill（含它们的 references）。 */
const REMOVED_SKILLS = [
  'dev-role-developer',
  'dev-role-tester',
  'dev-role-reviewer',
  'dev-test-strategy',
  'dev-review-strategy',
] as const

/** 上游 core 的保留 Skill 名：领域 Skill 不得占用。 */
const CORE_RESERVED_SKILLS = ['rsi-evolution', 'skill-authorship', 'task-authorship']

/** `skills/` 下的一级目录名（排序后）。 */
function skillDirectories(): string[] {
  return readdirSync(SKILLS_ROOT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
}

/** 读取并解析某个 Skill 的 SKILL.md。 */
function readSkillFrontmatter(name: string) {
  const file = path.join(SKILLS_ROOT, name, 'SKILL.md')
  return parseFirmwareSkillMarkdown(readFileSync(file, 'utf8'), file)
}

describe('DEV_DOMAIN 声明', () => {
  it('身份字段稳定，恰好 18 个 Skill 且名称唯一', () => {
    expect(DEV_DOMAIN.id).toBe('dev')
    expect(DEV_DOMAIN.version).toMatch(/^\d+\.\d+\.\d+$/)
    expect(DEV_DOMAIN.displayName.length).toBeGreaterThan(0)
    expect(DEV_DOMAIN.skills).toHaveLength(18)

    const names = DEV_DOMAIN.skills.map((skill) => skill.name)
    expect(new Set(names).size).toBe(names.length)
    expect(names).toEqual(EXPECTED_SKILL_NAMES)
  })

  it('声明的 Skill 集合与 skills/ 目录精确相等（不多不少）', () => {
    const declared = DEV_DOMAIN.skills.map((skill) => skill.name).sort()
    expect(declared).toEqual(skillDirectories())
  })

  it('不占用 core 的保留 Skill 名', () => {
    for (const skill of DEV_DOMAIN.skills) {
      expect(CORE_RESERVED_SKILLS).not.toContain(skill.name)
    }
  })
})

describe.each(EXPECTED_SKILL_NAMES)('Skill %s', (name) => {
  const declared = DEV_DOMAIN.skills.find((skill) => skill.name === name)

  it('已声明且 dir 是存在的一级目录绝对路径', () => {
    expect(declared).toBeDefined()
    const dir = (declared as { dir: string }).dir
    expect(path.isAbsolute(dir)).toBe(true)
    expect(path.basename(dir)).toBe(name)
    expect(path.dirname(dir)).toBe(SKILLS_ROOT)
    expect(existsSync(dir)).toBe(true)
    expect(statSync(dir).isDirectory()).toBe(true)
    expect(existsSync(path.join(dir, 'SKILL.md'))).toBe(true)
  })

  it('frontmatter.name 与目录名 / 声明名一致，description 与 whenToUse 非空', () => {
    const declaredSkill = declared as {
      name: string
      description: string
      dir: string
    }
    const parsed = readSkillFrontmatter(name)

    expect(parsed.name).toBe(declaredSkill.name)
    expect(parsed.name).toBe(path.basename(declaredSkill.dir))
    expect(parsed.description.trim()).not.toBe('')
    expect(parsed.whenToUse.trim()).not.toBe('')

    // 声明侧 description 是模型侧可见描述，不能为空（与 frontmatter 同源）。
    expect(declaredSkill.description.trim()).not.toBe('')

    // 正文已剥离 frontmatter，模型可见内容不含元数据围栏。
    expect(parsed.content.startsWith('---')).toBe(false)
    expect(parsed.content.trim().length).toBeGreaterThan(0)
  })
})

describe.each(STACK_SKILLS)('栈 skill %s', (name) => {
  it('首节是「## 检测信号（什么时候读我）」，并写下了本栈的判据', () => {
    const content = readSkillFrontmatter(name).content
    const headings = content.split('\n').filter((line) => line.startsWith('## '))
    expect(headings[0], `${name} 的首节不是检测信号`).toBe('## 检测信号（什么时候读我）')
    // 防空转：首节之后必须真有内容，不是空壳标题。
    const body = content.slice(content.indexOf(headings[0]) + headings[0].length)
    expect(body.trim().length).toBeGreaterThan(0)
  })

  it('正文不再指向第二层 references 路由', () => {
    const content = readSkillFrontmatter(name).content
    expect(content).not.toContain('references/<stack>')
  })
})

describe('旧结构已删除', () => {
  it('5 个旧 Skill（角色 skill 与两份策略 skill）已不在清单里', () => {
    const names = DEV_DOMAIN.skills.map((skill) => skill.name)
    for (const removed of REMOVED_SKILLS) {
      expect(names, `${removed} 仍在 DEV_DOMAIN.skills 里`).not.toContain(removed)
      expect(existsSync(path.join(SKILLS_ROOT, removed)), `${removed} 目录还在`).toBe(false)
    }
  })

  it('skills/ 下不再有第二层 references 目录（栈内容只住一份正文）', () => {
    // dev-ui-verify / dev-ui-review 的 references 是它们自己的补充材料，不属于栈路由，保留。
    const allowed = new Set(['dev-ui-verify', 'dev-ui-review'])
    const withReferences = readdirSync(SKILLS_ROOT, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !allowed.has(entry.name))
      .filter((entry) => existsSync(path.join(SKILLS_ROOT, entry.name, 'references')))
      .map((entry) => entry.name)
    expect(withReferences).toEqual([])
  })
})

describe('Leader 人设', () => {
  it('personaMarkdown 非空、以 "# Dev Leader" 开头且在 64 KB 以内', () => {
    const markdown = DEV_DOMAIN.personaMarkdown
    expect(markdown.trim().length).toBeGreaterThan(0)
    expect(markdown.startsWith('# Dev Leader')).toBe(true)
    expect(Buffer.byteLength(markdown, 'utf8')).toBeLessThan(64 * 1024)
  })

  it('LEADER_PERSONA 与 DEV_DOMAIN.personaMarkdown 同源（同一字符串）', () => {
    expect(LEADER_PERSONA).toBe(DEV_DOMAIN.personaMarkdown)
  })

  it('人设承载 Leader 的关键规则段落（阶段 / Red Lines / 检查清单）', () => {
    const markdown = DEV_DOMAIN.personaMarkdown
    expect(markdown).toContain('## 阶段 1 · 对齐')
    expect(markdown).toMatch(/Red Lines/)
    expect(markdown).toContain('- [ ]')
  })

  it('人设正文与派发契约正文都不再残留卡片长度旧口径', () => {
    const legacy = /1600|2000 字符|≤\s*25 行/
    expect(DEV_DOMAIN.personaMarkdown).not.toMatch(legacy)
    expect(readSkillFrontmatter('dev-dispatch-contract').content).not.toMatch(legacy)
  })

  it('不再残留 team / solo / size 与小数阶段编号的旧口径', () => {
    expect(DEV_DOMAIN.personaMarkdown).not.toMatch(/solo|size=S|阶段 1\.5|2–3\.5/)
  })
})
