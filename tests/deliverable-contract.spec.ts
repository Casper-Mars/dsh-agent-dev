/**
 * 交付物契约机检（5 条）。
 *
 * 判据一句话：任务 PR 怎么建、正文写什么、Developer 怎么回执、派发卡有哪些字段——
 * 这四件事已经写进 `skills/` 与 `cordis.patch.yml`，本文件用机检把它们钉住；
 * 再加一条全仓反向断言，挡住「能力指令回流到人设 / 卡片 / 技能正文」。
 *
 * 1. **任务 PR 建法**：`skills/dev-worktree-git/SKILL.md` 的任务 PR 命令含 `--draft`，
 *    且全仓不再出现 `--body "Closes` 这种单行正文形态；
 * 2. **正文三层**：同一份技能的正文模板里能搜到「为什么改 / 怎么验 / 风险与回滚」三层语义
 *    （顺序固定、小节名不限），并写明「小节名不限、缺一层即不合格」；
 * 3. **Developer 交付口径**：`cordis.patch.yml` 的 Developer prefix 含「转 ready」（`gh pr ready`）
 *    与回执四要素（结论 / 结果与退出码 / 未覆盖项 / 风险）；
 * 4. **派发契约模板**：`skills/dev-dispatch-contract/SKILL.md` 的模板字段 1–11 连续，
 *    无「第 12 项」、无 `§2.3` 残留；
 * 5. **全仓反向**：`skills/` 下全部 md + `src/persona/LEADER.md` + `cordis.patch.yml` + `AGENTS.md`
 *    + `README.md` 零命中能力指令指纹（`STACK=` / `SKILL=` / `DETECT=` / `SKILL_TOOL=` / `REF=` /
 *    「按栈加载」/「三锚点」）。注释里出现同样算残留，所以按行扫原文，不剥注释。
 *
 * 「栈 skill」**不在禁列**：它是「栈技能这类东西」的名字（`AGENTS.md` 目录说明、配方 B 等处都是
 * 正当用法），禁了会变成永久红。本文件的第 5 条反过来把「栈 skill 到处都在」当作正向对照。
 *
 * 防空转口径（每条断言前先证被查对象真的读到了）：
 * 先证扫描面非空（文件列表非空、每份文件内容非空、总字符数有下限），再证判定函数对本条指纹
 * 真的会命中（内存样本，不落盘），最后才断言「含 / 不含」。路径写错、文件读空、正则写松，
 * 都必须先在这里变红，而不是静默变绿。
 */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url))
const SKILLS_ROOT = path.join(REPO_ROOT, 'skills')
const WORKTREE_GIT_SKILL = path.join(SKILLS_ROOT, 'dev-worktree-git', 'SKILL.md')
const DISPATCH_CONTRACT_SKILL = path.join(SKILLS_ROOT, 'dev-dispatch-contract', 'SKILL.md')
const PATCH_FILE = path.join(REPO_ROOT, 'cordis.patch.yml')
const LEADER_PERSONA = path.join(REPO_ROOT, 'src', 'persona', 'LEADER.md')

/** 全仓扫描目录（递归取 `*.md`）与单文件。 */
const REVERSE_SCAN_DIRS = ['skills', 'src/persona'] as const
const REVERSE_SCAN_FILES = ['cordis.patch.yml', 'AGENTS.md', 'README.md'] as const

/** 被禁的能力指令指纹：字段形态 5 项 + 短语 2 项。 */
const FORBIDDEN_CAPABILITY_TOKENS = [
  'STACK=',
  'SKILL=',
  'DETECT=',
  'SKILL_TOOL=',
  'REF=',
  '按栈加载',
  '三锚点',
] as const

/** 单行 PR 正文形态：正文三层必须走 `--body-file`，不许 `--body` 硬塞。 */
const SINGLE_LINE_BODY_TOKEN = '--body "Closes'

/** PR 正文三层：词序固定，小节名不限。 */
const PR_BODY_LAYERS = ['为什么改', '怎么验', '风险与回滚'] as const

/** Developer 回执四要素。 */
const RECEIPT_ELEMENTS = ['结论', '结果与退出码', '未覆盖项', '风险'] as const

/** 派发契约模板的 11 个字段号。 */
const DISPATCH_FIELD_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const

/** 递归列出目录下的 `*.md`（返回绝对路径，已排序）。 */
function listMarkdownFiles(dir: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) files.push(...listMarkdownFiles(full))
    else if (entry.name.endsWith('.md')) files.push(full)
  }
  return files.sort()
}

/** 相对仓库根的路径，报错信息里可读。 */
function rel(file: string): string {
  return path.relative(REPO_ROOT, file)
}

interface ScannedFile {
  readonly rel: string
  readonly text: string
}

/** 读一份待检文件；用绝对路径读，避免 cwd 差异。 */
function readScanned(file: string): ScannedFile {
  return { rel: rel(file), text: readFileSync(file, 'utf8') }
}

/** 全仓反向断言的语料：两个目录下的 md + 三个清单文件。 */
function reverseCorpus(): ScannedFile[] {
  const files = [
    ...REVERSE_SCAN_DIRS.flatMap((dir) => listMarkdownFiles(path.join(REPO_ROOT, dir))),
    ...REVERSE_SCAN_FILES.map((file) => path.join(REPO_ROOT, file)),
  ]
  return files.map(readScanned)
}

/**
 * 找出一份文件里命中的指纹。
 *
 * 按行扫原文：注释（`# ...`）里的同词也算残留，所以不剥注释、不剥 frontmatter。
 */
function findTokens(entry: ScannedFile, tokens: readonly string[]): string[] {
  const hits: string[] = []
  entry.text.split(/\r?\n/).forEach((line, index) => {
    for (const token of tokens) {
      if (line.includes(token)) hits.push(`${entry.rel}:${index + 1} → ${token}`)
    }
  })
  return hits
}

/**
 * 把 `gh pr create` 命令按续行（结尾反斜杠）拼成完整命令块。
 *
 * 一份技能里可能有多条建 PR 的命令（任务 PR 与收尾 PR），所以返回数组由调用方再筛。
 */
function collectCreatePrBlocks(text: string): string[] {
  const lines = text.split(/\r?\n/)
  const blocks: string[] = []
  for (let i = 0; i < lines.length; i += 1) {
    if (!lines[i].includes('gh pr create')) continue
    let block = lines[i]
    let cursor = i
    while (lines[cursor].trimEnd().endsWith('\\') && cursor + 1 < lines.length) {
      cursor += 1
      block += `\n${lines[cursor]}`
    }
    blocks.push(block)
  }
  return blocks
}

/** 只留任务 PR 的命令块（`--head "task/...`），收尾 PR 不算。 */
function taskPrBlocks(blocks: readonly string[]): string[] {
  return blocks.filter((block) => /--head\s+"?task\//.test(block))
}

/**
 * 取一个围栏代码块：块内同时包含全部 `markers` 才返回块正文，否则 `null`。
 *
 * 围栏允许缩进——`skills/dev-worktree-git/SKILL.md` 的正文模板就缩进在列表项里。
 */
function fenceBlockContaining(text: string, markers: readonly string[]): string | null {
  const lines = text.split(/\r?\n/)
  let open = -1
  for (let i = 0; i < lines.length; i += 1) {
    if (!/^\s*```/.test(lines[i])) continue
    if (open === -1) {
      open = i
      continue
    }
    const body = lines.slice(open + 1, i).join('\n')
    open = -1
    if (markers.every((marker) => body.includes(marker))) return body
  }
  return null
}

/** 截取 `start` 到其后第一个 `end` 之间的正文；任一端缺失返回 `null`。 */
function sliceBetween(text: string, start: string, end: string): string | null {
  const from = text.indexOf(start)
  if (from === -1) return null
  const to = text.indexOf(end, from + start.length)
  if (to === -1) return null
  return text.slice(from, to)
}

/** 递归收集 YAML 里所有 `prefix` 文本（三段人设前缀就写在这个字段上）。 */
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

/** 从模板块里按行首 `N. ` 抽字段号（顺序即出现顺序）。 */
function extractFieldNumbers(block: string): number[] {
  const numbers: number[] = []
  for (const line of block.split(/\r?\n/)) {
    const match = /^(\d{1,2})[.、]\s/.exec(line)
    if (match) numbers.push(Number(match[1]))
  }
  return numbers
}

describe('1. 任务 PR 建法', () => {
  it('任务 PR 命令含 --draft，且全仓没有 --body "Closes 单行正文形态', () => {
    const skillText = readFileSync(WORKTREE_GIT_SKILL, 'utf8')
    // 防空转：文件读成空串时下面所有断言都会静默成立。
    expect(skillText.trim().length, `${rel(WORKTREE_GIT_SKILL)} 是空的`).toBeGreaterThan(0)

    const blocks = collectCreatePrBlocks(skillText)
    expect(blocks.length, 'dev-worktree-git 里一条 gh pr create 命令都没收到').toBeGreaterThan(0)

    const taskBlocks = taskPrBlocks(blocks)
    expect(taskBlocks.length, '没找到任务 PR 的建法命令（--head "task/..."）').toBeGreaterThan(0)
    for (const block of taskBlocks) {
      expect(block, `任务 PR 的建法缺 --draft：\n${block}`).toContain('--draft')
    }

    // 防空转：把 --draft 从命令里摘掉，同一套筛选 + 断言必须判得出来（内存样本，不落盘）。
    const doctored = collectCreatePrBlocks(taskBlocks[0].replace(' --draft', ''))
    expect(
      taskPrBlocks(doctored).some((block) => !block.includes('--draft')),
      '摘掉 --draft 后仍当作合格，说明这条断言空转',
    ).toBe(true)

    const corpus = reverseCorpus()
    expect(corpus.length, '扫描面为空：路径写错或目录读不到').toBeGreaterThan(0)
    for (const entry of corpus) {
      expect(entry.text.trim().length, `${entry.rel} 是空的`).toBeGreaterThan(0)
    }

    const hits = corpus.flatMap((entry) => findTokens(entry, [SINGLE_LINE_BODY_TOKEN]))
    expect(hits, `仍有单行 PR 正文形态：${hits.join(' | ')}`).toEqual([])

    // 防空转：判定函数对样本必须命中，否则「零命中」可能只是没在找。
    expect(
      findTokens({ rel: 'sample.md', text: 'gh pr create --body "Closes #1"' }, [SINGLE_LINE_BODY_TOKEN]),
    ).toEqual(['sample.md:1 → --body "Closes'])
  })
})

describe('2. PR 正文三层', () => {
  it('正文模板含为什么改 / 怎么验 / 风险与回滚，且写明小节名不限、缺一层即不合格', () => {
    const skillText = readFileSync(WORKTREE_GIT_SKILL, 'utf8')
    expect(skillText.trim().length, `${rel(WORKTREE_GIT_SKILL)} 是空的`).toBeGreaterThan(0)

    const template = fenceBlockContaining(skillText, PR_BODY_LAYERS)
    expect(template, `正文模板里找不到三层语义：${PR_BODY_LAYERS.join(' / ')}`).not.toBeNull()
    const block = template as string
    expect(block.trim().length, '正文模板是空的').toBeGreaterThan(0)

    // 三层按「为什么改 → 怎么验 → 风险与回滚」的先后出现，缺一层或换序都算不合格。
    const positions = PR_BODY_LAYERS.map((layer) => block.indexOf(layer))
    positions.forEach((position, index) => {
      expect(position, `正文模板缺「${PR_BODY_LAYERS[index]}」`).toBeGreaterThan(-1)
    })
    for (let i = 1; i < positions.length; i += 1) {
      expect(positions[i], `${PR_BODY_LAYERS[i]} 出现在 ${PR_BODY_LAYERS[i - 1]} 之前`).toBeGreaterThan(
        positions[i - 1],
      )
    }

    // 契约原文必须交代「小节名不限」（否则名字一变就成硬约束）与「缺一层即不合格」。
    expect(skillText, '没写明「小节名不限」').toMatch(/小节名不限/)
    expect(skillText, '没写明「缺一层即不合格」').toMatch(/缺一层[^。]{0,12}不合格/)

    // 防空转：把其中一层从模板里换掉，取模板这一步必须落空（证明确实是靠三层语义定位的）。
    expect(
      fenceBlockContaining(skillText.replace('## 怎么验', '## 验收方式'), PR_BODY_LAYERS),
      '删掉一层语义仍能取到模板，说明三层定位没接上',
    ).toBeNull()
  })
})

describe('3. Developer 交付口径', () => {
  it('Developer prefix 含转 ready 与回执四要素', () => {
    const prefixes = collectPrefixes(parse(readFileSync(PATCH_FILE, 'utf8')) as unknown)
    expect(prefixes.length, 'cordis.patch.yml 里一个 persona prefix 都没解析出来').toBeGreaterThan(0)

    const developerPrefixes = prefixes.filter((prefix) => prefix.includes('你是 Developer 子 agent'))
    expect(developerPrefixes, 'cordis.patch.yml 里定位不到唯一的 Developer prefix').toHaveLength(1)
    const prefix = developerPrefixes[0] as string
    expect(prefix.trim().length, 'Developer prefix 是空的').toBeGreaterThan(0)

    // 转 ready：命令与语义都要在（只有「draft」没有「转 ready」= 交付链条断在最后一步）。
    expect(prefix, 'Developer prefix 没有 gh pr ready').toContain('gh pr ready')
    expect(prefix, 'Developer prefix 没写「转 ready」').toMatch(/转\s*ready/)

    // 四要素：只取回执那一段，避免「风险」等词散落在别处造成误判。
    const receipt = sliceBetween(prefix, '回执凑齐四要素', '另（取证手法')
    expect(receipt, '回执四要素那一段定位不到（锚点句变了？）').not.toBeNull()
    const receiptText = receipt as string
    expect(receiptText.trim().length, '回执四要素那段是空的').toBeGreaterThan(0)
    // 回执段里的要素条目必须正好是这四条：少一条是漏项，多一条（例如把「过程」也写成要素）
    // 说明口径变形——两种都算不合格。
    const bulletLabels = receiptText
      .split(/\r?\n/)
      .map((line) => /^\s*- ([^：]+)：/.exec(line)?.[1])
      .filter((label): label is string => label !== undefined)
    expect(bulletLabels.sort(), `回执要素不是「${RECEIPT_ELEMENTS.join(' / ')}」`).toEqual(
      [...RECEIPT_ELEMENTS].sort(),
    )

    // 防空转：定位到的确实是 Developer 那一段，而不是把三段 prefix 串在一起——
    // 串起来的话「四要素」「gh pr ready」可能来自 Tester / Reviewer，这条断言就没查 Developer。
    expect(prefix, '定位到的段落里混进了 Tester 人设').not.toContain('你是 Tester 子 agent')
    expect(prefix, '定位到的段落里混进了 Reviewer 人设').not.toContain('你是 Reviewer 子 agent')
  })
})

describe('4. 派发契约模板', () => {
  it('模板字段 1–11 连续，无第 12 项、无 §2.3 残留', () => {
    const contractText = readFileSync(DISPATCH_CONTRACT_SKILL, 'utf8')
    expect(contractText.trim().length, `${rel(DISPATCH_CONTRACT_SKILL)} 是空的`).toBeGreaterThan(0)

    const template = fenceBlockContaining(contractText, ['📋 任务上下文'])
    expect(template, '派发契约里找不到 11 字段模板块（📋 任务上下文）').not.toBeNull()
    const block = template as string

    const numbers = extractFieldNumbers(block)
    expect(numbers.length, '模板块里一个字段号都没抽到').toBeGreaterThan(0)
    expect(numbers, `模板字段号不是 1–11 连续：${numbers.join(',')}`).toEqual([...DISPATCH_FIELD_NUMBERS])

    // 防空转：多塞一个「12.」，抽取函数必须看得见（否则「没有第 12 项」可能只是没抽到）。
    expect(extractFieldNumbers(`${block}\n12. 越界字段`)).toEqual([...DISPATCH_FIELD_NUMBERS, 12])

    expect(contractText, '派发契约里还有「第 12 项」残留').not.toMatch(/第\s*12\s*项/)
    expect(contractText, '派发契约里还有 §2.3 残留').not.toMatch(/§\s*2\.3/)
  })
})

describe('5. 全仓反向断言', () => {
  it('skills / 人设 / 配置零命中能力指令指纹', () => {
    const corpus = reverseCorpus()
    expect(corpus.length, '扫描面为空：路径写错或目录读不到').toBeGreaterThan(0)

    // 防空转之一：范围必须真的覆盖到每类文件（少一类就等于少一道检查）。
    const rels = corpus.map((entry) => entry.rel)
    for (const expected of ['src/persona/LEADER.md', 'cordis.patch.yml', 'AGENTS.md', 'README.md']) {
      expect(rels, `扫描面缺 ${expected}`).toContain(expected)
    }
    expect(rels.filter((file) => file.startsWith('skills/')).length).toBeGreaterThan(10)

    // 防空转之二：每份文件都得有内容，总字符数有下限（读空、只读到 frontmatter 都要先红）。
    for (const entry of corpus) {
      expect(entry.text.trim().length, `${entry.rel} 是空的`).toBeGreaterThan(0)
    }
    const totalChars = corpus.reduce((sum, entry) => sum + entry.text.length, 0)
    expect(totalChars, `扫描面只有 ${totalChars} 字符，明显没读到正文`).toBeGreaterThan(100_000)

    // 防空转之三：判定函数对每个被禁指纹都要命中（内存样本，含注释行）。
    for (const token of FORBIDDEN_CAPABILITY_TOKENS) {
      expect(
        findTokens({ rel: 'sample.md', text: `# 注释里的 ${token} 也算残留` }, [token]),
        `判定函数对 ${token} 没命中，这条反向断言会静默失明`,
      ).toEqual([`sample.md:1 → ${token}`])
    }

    // 禁列边界：「栈 skill」是正当用法的名字，不在禁列，且在扫描面里大量存在。
    expect(FORBIDDEN_CAPABILITY_TOKENS as readonly string[]).not.toContain('栈 skill')
    const allowedHits = corpus.flatMap((entry) => findTokens(entry, ['栈 skill']))
    expect(allowedHits.length, '扫描面里一个「栈 skill」都没有，说明读的不是这批文件').toBeGreaterThan(0)

    const hits = corpus.flatMap((entry) => findTokens(entry, FORBIDDEN_CAPABILITY_TOKENS))
    expect(hits, `能力指令回流：${hits.join(' | ')}`).toEqual([])
  })
})
