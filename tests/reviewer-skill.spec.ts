/**
 * reviewer 技能的**引用关系硬约束**（方案 §6.1 / §6.2）。
 *
 * 判据一句话：同一份评审规则在仓库里只有一处正文。reviewer 的两份技能只允许
 * **引用** `dev-code-review`，不允许复述它的门禁表、反合理化表、红旗清单与输出契约；
 * 出现第二份正文就是漂移起点。四条断言全部可执行，不靠人工肉眼。
 *
 * 另附一条角色边界机检：reviewer 不出验收结论（不碰 PR、不判 PASS / FAIL），
 * 避免它与 Tester 的职责重复。
 */
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url))
const SKILLS_ROOT = path.join(REPO_ROOT, 'skills')

/** 读取某个 Skill 的模型可见正文（剥离 frontmatter）。 */
function readSkillBody(name: string): string {
  const raw = readFileSync(path.join(SKILLS_ROOT, name, 'SKILL.md'), 'utf8')
  return raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
}

/** 允许引用 `dev-code-review` 的两份 reviewer 正文。 */
const REVIEWER_SKILLS = ['dev-role-reviewer', 'dev-review-strategy'] as const

/** 唯一正文：Developer 自审与 Reviewer 评审共用这一份。 */
const CODE_REVIEW_BODY = readSkillBody('dev-code-review')

/** `dev-code-review` 的独有小节标题——reviewer 正文里一条都不许出现。 */
const CODE_REVIEW_ONLY_HEADINGS = [
  '## Iron Law',
  '## 门禁',
  '## 反合理化',
  '## 红旗',
  '## 输出契约',
]

/** 按空行切段后，长度 ≥ 40 字的段落（短句 / 命令片段不算抄袭单位）。 */
function paragraphsOf(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter((block) => block.length >= 40)
}

describe('reviewer 技能只引用 dev-code-review、不复制正文', () => {
  it('两份正文都引用了 dev-code-review', () => {
    for (const name of REVIEWER_SKILLS) {
      expect(readSkillBody(name), `${name} 未引用 dev-code-review`).toContain('dev-code-review')
    }
  })

  it('dev-code-review 的独有小节标题不在 reviewer 正文里复现', () => {
    // 先确认这些标题确实是 dev-code-review 的（防止标题改名后本断言变成空转）。
    for (const heading of CODE_REVIEW_ONLY_HEADINGS) {
      expect(CODE_REVIEW_BODY).toContain(heading)
    }

    for (const name of REVIEWER_SKILLS) {
      const body = readSkillBody(name)
      for (const heading of CODE_REVIEW_ONLY_HEADINGS) {
        expect(body.includes(heading), `${name} 复现了独有小节「${heading}」`).toBe(false)
      }
    }
  })

  it('段落级零重叠（挡「换个标题整段抄」）', () => {
    const source = new Set(paragraphsOf(CODE_REVIEW_BODY))

    for (const name of REVIEWER_SKILLS) {
      const overlap = paragraphsOf(readSkillBody(name)).filter((block) => source.has(block))
      expect(overlap, `${name} 与 dev-code-review 有重叠段落：${overlap.join(' | ')}`).toEqual([])
    }
  })
})

describe('reviewer 的角色边界可机检', () => {
  it('dev-role-reviewer 明确不碰 PR、不出验收结论，且结论词不是 PASS / FAIL', () => {
    const body = readSkillBody('dev-role-reviewer')

    expect(body).toContain('不碰 PR')
    expect(body).toContain('不出验收结论')

    // 允许「不判 PASS / FAIL」这类否定句，但不允许把 PASS / FAIL 当结论词写。
    const asVerdict = body.split('\n').filter((line) => /^结论：(.*PASS|.*FAIL)/.test(line))
    expect(asVerdict, `结论词只能是 blocked / comment / ok，实际出现：${asVerdict.join(' | ')}`).toEqual([])
  })
})
