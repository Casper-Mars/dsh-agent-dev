/**
 * 交付物契约机检（5 条）。
 *
 * 判据一句话：任务 PR 怎么建、正文写什么、Developer 怎么回执、派发卡有哪些字段——
 * 这四件事已经写进 `skills/` 与 `cordis.patch.yml`，本文件用机检把它们钉住；
 * 再加一条全仓反向断言，挡住「能力指令回流到人设 / 卡片 / 技能正文」。
 *
 * 1. **任务 PR 建法**：`skills/dev-worktree-git/SKILL.md` 的任务 PR 命令含 `--draft` 与
 *    `--body-file`，且全仓零命中单行正文形态（`--body "Closes` 及其引号 / 等号 / 空格变体）；
 * 2. **正文三层**：模板固定「为什么改 / 怎么验 / 风险与回滚」三个小节名（顺序固定），
 *    并写明「小节名不限、缺一层即不合格」——「小节名不限」说的是**实际写 PR 的人**，
 *    不是模板本身（Leader 裁定；契约措辞对齐见 t_26dev_8）；
 * 3. **Developer 交付口径**：`cordis.patch.yml` 的 Developer prefix 里「验收通过」与
 *    `gh pr ready` 正向共现、且没有「不要 / 禁止 / 不许」这类否定式；回执四要素
 *    （结论 / 结果与退出码 / 未覆盖项 / 风险）每条都要有内容，允许另有多余条目；
 * 4. **派发契约模板**：`skills/dev-dispatch-contract/SKILL.md` 的模板字段 1–11 连续，
 *    无「第 12 项」、无 `§2.3` 残留；
 * 5. **全仓反向**：`skills/` 下全部 md + `src/persona/LEADER.md` + `cordis.patch.yml` +
 *    `AGENTS.md` + `README.md` 零命中能力指令指纹。指纹**不写在本文件**：正则口径与期望值集
 *    都来自 `tests/persona-routing-fingerprints.ts`（`CAPABILITY_INSTRUCTION_FINGERPRINTS` /
 *    `CAPABILITY_INSTRUCTION_EXPECTED_VALUES`），避免第二份指纹表漂移。
 *
 * 「栈 skill」**不在禁列**：它是「栈技能这类东西」的名字（`AGENTS.md` 目录说明、配方 B 等处
 * 都是正当用法），禁了会变成永久红；也不给它加搭配守卫（`AGENTS.md` 有「栈 skill 的
 * 『## 检测信号』必须是首节」这类正当治理句，搭配级守卫只会误红）。本文件把
 * 「栈 skill 到处都在」当作正向对照，证明扫描的是真正文。
 *
 * 防空转口径（每条断言前先证被查对象真的读到了）：
 * 先证扫描面非空（文件列表非空、每份文件内容非空、总字符数有下限），再证判定函数对本条
 * 的每一种变体真的会命中、对不该命中的样本真的不命中（内存样本，不落盘），最后才断言结论。
 * 路径写错、文件读空、正则写松、指纹被削，都必须先在这里变红，而不是静默变绿。
 */
import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'
import {
  CAPABILITY_INSTRUCTION_EXPECTED_VALUES,
  CAPABILITY_INSTRUCTION_FINGERPRINTS,
  type CapabilityFingerprint,
} from './persona-routing-fingerprints'

const REPO_ROOT = fileURLToPath(new URL('..', import.meta.url))
const SKILLS_ROOT = path.join(REPO_ROOT, 'skills')
const WORKTREE_GIT_SKILL = path.join(SKILLS_ROOT, 'dev-worktree-git', 'SKILL.md')
const DISPATCH_CONTRACT_SKILL = path.join(SKILLS_ROOT, 'dev-dispatch-contract', 'SKILL.md')
const PATCH_FILE = path.join(REPO_ROOT, 'cordis.patch.yml')
const LEADER_PERSONA = path.join(REPO_ROOT, 'src', 'persona', 'LEADER.md')

/** 全仓扫描目录（递归取 `*.md`）与单文件。 */
const REVERSE_SCAN_DIRS = ['skills', 'src/persona'] as const
const REVERSE_SCAN_FILES = ['cordis.patch.yml', 'AGENTS.md', 'README.md'] as const

/**
 * 单行 PR 正文形态：正文三层必须走 `--body-file`，不许 `--body` 硬塞。
 *
 * 两层放宽，各自都对应一种实测能绕过的写法：
 * - **引号 / 等号 / 空白**放宽成一个可交替的字符集 `[\s="']*`：`--body = 'Closes'` 里等号与空白
 *   是交错的，写成「空白 + 一个可选分隔符 + 空白」就会漏判。字符集不含 `-`，所以
 *   `--body-file "/tmp/..."` 不会被误命中；
 * - **关闭关键字**认全 `Closes` / `Fixes` / `Resolves`（大小写不敏感）：只看 `Closes` 时
 *   `gh pr create … --body "fixes #3"` 仍然全绿。
 *
 * 两个放宽都**挂在 `--body` 前缀上**，不是「出现 Fixes 就红」——正文里聊「这个 PR fixes 了什么」
 * 不该被这条反向断言打成残留。
 */
const SINGLE_LINE_BODY_PATTERN = /--body[\s="']*(?:Closes|Fixes|Resolves)\b/i

/** PR 正文模板的定位锚点：这句话说的是「正文写什么」，不含任何一条层名。 */
const PR_BODY_TEMPLATE_ANCHOR = '正文按三层写'

/** PR 正文三层：词序固定，小节名不限。 */
const PR_BODY_LAYERS = ['为什么改', '怎么验', '风险与回滚'] as const

/** 回执四要素，以及每条必须写到的内容关键词（只有标签 = 不合格）。 */
const RECEIPT_ELEMENT_KEYWORDS = [
  { element: '结论', keyword: '做完' },
  { element: '结果与退出码', keyword: 'commit' },
  { element: '未覆盖项', keyword: 'AC' },
  { element: '风险', keyword: '回滚' },
] as const

/** 派发契约模板的 11 个字段号。 */
const DISPATCH_FIELD_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const

/**
 * 否定式词表：故意不含单独的「别」「勿」——中文里「区别 / 分别 / 特别」太常见，
 * 进了窗口就会误伤正当句（「这条是转 ready 的唯一触发」本来就没有否定）。
 */
const NEGATION_SOURCE = '不要|禁止|不许|不得|不能|不准|严禁|请勿'

/** 「转 ready」的两种写法：命令形态与语义形态。 */
const READY_NEEDLES = [/gh pr ready/, /转\s*ready/] as const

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
 * 找出单行正文形态的命中位置。
 *
 * 按行扫原文：注释（`# ...`）里的同词也算残留，所以不剥注释、不剥 frontmatter。
 */
function findSingleLineBody(entry: ScannedFile): string[] {
  const hits: string[] = []
  entry.text.split(/\r?\n/).forEach((line, index) => {
    if (SINGLE_LINE_BODY_PATTERN.test(line)) hits.push(`${entry.rel}:${index + 1} → ${line.trim()}`)
  })
  return hits
}

/** 按共享指纹表扫一份文件，返回 `文件:行 → 指纹名`（按行匹配，指纹不跨行）。 */
function findCapabilityTokens(entry: ScannedFile, fingerprints: readonly CapabilityFingerprint[]): string[] {
  const hits: string[] = []
  entry.text.split(/\r?\n/).forEach((line, index) => {
    for (const fingerprint of fingerprints) {
      if (fingerprint.hit(line)) hits.push(`${entry.rel}:${index + 1} → ${fingerprint.value}`)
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
 * 取 `anchor` 之后的第一段围栏代码块。
 *
 * 定位**只认锚点句**，不认三条层名：契约自己写着「小节名不限」，用层名当定位前提会把
 * 合契约的改写误判成红。围栏允许缩进——该模板就缩进在列表项里。
 */
function firstFenceBlockAfter(text: string, anchor: string): string | null {
  const at = text.indexOf(anchor)
  if (at === -1) return null
  const match = /^[ \t]*```[^\n]*\n([\s\S]*?)^[ \t]*```/m.exec(text.slice(at))
  return match ? match[1] : null
}

/**
 * 取含 `markers` 的围栏代码块（锚点落在块**内部**时用这个）。
 *
 * 与 `firstFenceBlockAfter` 的分工：派发模板的锚点是块内首行（📋 任务上下文），
 * 正文模板的锚点却是块外的一句说明（正文按三层写）——两种都只按锚点定位，不按内容语义定位。
 */
function fenceBlockContaining(text: string, markers: readonly string[]): string | null {
  const lines = text.split(/\r?\n/)
  let open = -1
  for (let i = 0; i < lines.length; i += 1) {
    if (!/^[ \t]*```/.test(lines[i])) continue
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

/**
 * 三层检查：缺哪几层、现有层按出现位置排出来。
 *
 * 单独抽成函数是为了让防空转样本能直接作用在「检查」这一步上（从模板里删掉一层，
 * 检查必须报缺，而不是让定位整体落空）。
 */
function prBodyLayerReport(block: string): { missing: string[]; order: string[] } {
  const present = PR_BODY_LAYERS.map((layer) => ({ layer, at: block.indexOf(layer) }))
    .filter((entry) => entry.at >= 0)
    .sort((a, b) => a.at - b.at)
  return {
    missing: PR_BODY_LAYERS.filter((layer) => block.indexOf(layer) === -1),
    order: present.map((entry) => entry.layer),
  }
}

/** 截取 `start` 到其后第一个 `end` 之间的正文；任一端缺失返回 `null`。 */
function sliceBetween(text: string, start: string, end: string): string | null {
  const from = text.indexOf(start)
  if (from === -1) return null
  const to = text.indexOf(end, from + start.length)
  if (to === -1) return null
  return text.slice(from, to)
}

/**
 * 正向搭配标志：「唯一触发 / 才执行 / 验收通过后」是准入写法，不是禁令。
 *
 * **它只用来抵消「同一句里的远距离强否定」，不能用来跳过紧邻否定**——先算紧邻否定、后看豁免，
 * 顺序反了就是后门：`验收通过后禁止执行 gh pr ready，保持 draft` 会被这句豁免吞掉。
 */
const POSITIVE_TRIGGER_MARKERS = ['唯一触发', '才执行', '验收通过后'] as const

/** 远距离强否定：同一句里 needle 前方出现这些词，即使隔了十几个字也算把准入写成了禁令。 */
const STRONG_NEGATION_SOURCE = '禁止|严禁|不许' as const

/** 取 `at` 所在的句子区间（句读含换行：人设是 YAML 块文本，换行就是断句）。 */
function sentenceAround(text: string, at: number): { start: number; end: number } {
  const breaks = '。！？；\n'
  let start = 0
  for (let i = at - 1; i >= 0; i -= 1) {
    if (breaks.includes(text[i])) {
      start = i + 1
      break
    }
  }
  let end = text.length
  for (let i = at; i < text.length; i += 1) {
    if (breaks.includes(text[i])) {
      end = i
      break
    }
  }
  return { start, end }
}

/**
 * 找出「把转 ready 写成禁令」的句子——契约要求的是**正向触发**，反写的句子仍然含
 * `gh pr ready` 三个字，存在性断言看不出来，所以要看 needle 前面。
 *
 * **判定顺序是这条守卫的全部要害**（反了就是后门）：
 * 1. 先算 needle 前 **≤6 字、同一句**里的否定词——有就**直接判红**，豁免词表不参与；
 * 2. 再看同一句里 needle **前方**有没有远距离强否定（禁止 / 严禁 / 不许）——有也判红，
 *    除非该句有正向搭配（「唯一触发 / 才执行 / 验收通过后」）；
 * 3. 两条都没命中才算正向。
 *
 * 这样 `验收通过后禁止执行 gh pr ready`（紧邻否定被豁免吞掉）与
 * `禁止：由 Developer 自行执行 gh pr ready`（否定隔了十几个字）两种反写都判得出来；
 * 而 `不要漏掉这一步：…`（否定离 needle 很远、且不是强否定）不会被误伤。
 */
function negatedReadyMentions(text: string, needle: RegExp, window = 6): string[] {
  const hits: string[] = []
  for (const match of text.matchAll(new RegExp(needle.source, 'g'))) {
    const at = match.index ?? 0
    const { start, end } = sentenceAround(text, at)
    const sentence = text.slice(start, end)

    // 1) 紧邻否定：先判红，不看豁免词表（否则「验收通过后禁止执行 …」会被吞掉）。
    const adjacent = text.slice(Math.max(start, at - window), at)
    if (new RegExp(NEGATION_SOURCE).test(adjacent)) {
      hits.push(`${adjacent.trim()} ▸ ${match[0]}`)
      continue
    }

    // 2) 远距离强否定 + 无正向搭配：也算把准入写成了禁令。
    const strong = new RegExp(STRONG_NEGATION_SOURCE).exec(text.slice(start, at))
    if (strong && !POSITIVE_TRIGGER_MARKERS.some((marker) => sentence.includes(marker))) {
      hits.push(`${strong[0]} … ▸ ${match[0]}`)
    }
  }
  return hits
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

/** 把回执段拆成「要素名 → 该条目的正文（含续行）」；非要素条目也照收，不判不合格。 */
function receiptBullets(receipt: string): Map<string, string> {
  const bullets = new Map<string, string>()
  let current: string | null = null
  for (const line of receipt.split(/\r?\n/)) {
    const match = /^\s*- ([^：]+)：(.*)$/.exec(line)
    if (match) {
      current = match[1].trim()
      bullets.set(current, match[2])
      continue
    }
    if (current !== null) bullets.set(current, `${bullets.get(current) ?? ''}${line.trim()}`)
  }
  return bullets
}

/**
 * 回执四要素的问题清单：缺条目、只有标签没内容、没写到该要素的内容关键词。
 *
 * 只要求「四条必须齐」，不要求「只能有四条」——回执里另有过程 / 备注类条目不算错。
 */
function receiptProblems(receipt: string): string[] {
  const bullets = receiptBullets(receipt)
  const problems: string[] = []
  for (const { element, keyword } of RECEIPT_ELEMENT_KEYWORDS) {
    const body = bullets.get(element)
    if (body === undefined) {
      problems.push(`回执缺要素「${element}」`)
      continue
    }
    if (body.trim().length < 8) problems.push(`回执要素「${element}」只有标签没有内容`)
    else if (!body.includes(keyword)) problems.push(`回执要素「${element}」没写到关键词「${keyword}」`)
  }
  return problems
}

/** 从模板块里按行首 `N. ` 抽字段号（允许前导空白，顺序即出现顺序）。 */
function extractFieldNumbers(block: string): number[] {
  const numbers: number[] = []
  for (const line of block.split(/\r?\n/)) {
    const match = /^\s*(\d{1,2})[.、]\s/.exec(line)
    if (match) numbers.push(Number(match[1]))
  }
  return numbers
}

describe('1. 任务 PR 建法', () => {
  it('任务 PR 命令含 --draft 与 --body-file，且全仓没有单行正文形态', () => {
    const skillText = readFileSync(WORKTREE_GIT_SKILL, 'utf8')
    // 防空转：文件读成空串时下面所有断言都会静默成立。
    expect(skillText.trim().length, `${rel(WORKTREE_GIT_SKILL)} 是空的`).toBeGreaterThan(0)

    const blocks = collectCreatePrBlocks(skillText)
    expect(blocks.length, 'dev-worktree-git 里一条 gh pr create 命令都没收到').toBeGreaterThan(0)

    const taskBlocks = taskPrBlocks(blocks)
    expect(taskBlocks.length, '没找到任务 PR 的建法命令（--head "task/..."）').toBeGreaterThan(0)
    for (const block of taskBlocks) {
      expect(block, `任务 PR 的建法缺 --draft：\n${block}`).toContain('--draft')
      // 正向口径：正文走文件，正是「不要单行正文」的另一面。
      expect(block, `任务 PR 的建法缺 --body-file：\n${block}`).toContain('--body-file')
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

    const hits = corpus.flatMap((entry) => findSingleLineBody(entry))
    expect(hits, `仍有单行 PR 正文形态：${hits.join(' | ')}`).toEqual([])

    // 防空转：引号 / 等号 / 空格 / 三个关闭关键字 / 大小写的变体都要命中，`--body-file` 必须不命中。
    const variants = [
      'gh pr create --body "Closes #1"',
      "gh pr create --body 'Closes #42'",
      "gh pr create --body='Closes'",
      'gh pr create --body = Closes',
      "gh pr create --body = 'Closes'",
      'gh pr create --body  Closes #7',
      'gh pr create --body "fixes #3"',
      "gh pr create --body='RESOLVES #9'",
    ]
    for (const variant of variants) {
      expect(SINGLE_LINE_BODY_PATTERN.test(variant), `单行正文变体没命中：${variant}`).toBe(true)
    }
    expect(
      SINGLE_LINE_BODY_PATTERN.test('gh pr create --body-file "/tmp/pr-body.md"'),
      '--body-file 被误判成单行正文形态',
    ).toBe(false)
    // 联合判定：关闭关键字离开 `--body` 前缀就不算残留（正文里正常聊「这个 PR fixes 了什么」）。
    expect(
      SINGLE_LINE_BODY_PATTERN.test('这段说明这个 PR fixes 了 #3 的问题，正文走 --body-file。'),
      '关闭关键字离开 --body 前缀仍被判残留，说明判定退化成「出现 Fixes 就红」',
    ).toBe(false)
  })
})

describe('2. PR 正文三层', () => {
  it('正文模板含为什么改 / 怎么验 / 风险与回滚，且写明小节名不限、缺一层即不合格', () => {
    const skillText = readFileSync(WORKTREE_GIT_SKILL, 'utf8')
    expect(skillText.trim().length, `${rel(WORKTREE_GIT_SKILL)} 是空的`).toBeGreaterThan(0)

    // 定位不依赖层名（契约写着「小节名不限」）：只认那句说明「正文按三层写」的锚点。
    const template = firstFenceBlockAfter(skillText, PR_BODY_TEMPLATE_ANCHOR)
    expect(
      template,
      `找不到「${PR_BODY_TEMPLATE_ANCHOR}」这句话，或它后面没有围栏模板——定位锚点变了`,
    ).not.toBeNull()
    const block = template as string
    expect(block.trim().length, '正文模板是空的').toBeGreaterThan(0)

    // 口径（Leader 裁定；契约措辞由 t_26dev_8 对齐，本卡不改 skills/）：
    // **模板固定这三个小节名**——正文检索与机检都要有落点，所以这里要求模板里出现
    // 「为什么改 / 怎么验 / 风险与回滚」三个词；
    // **实际写 PR 时小节名不限**（契约里「小节名不限」说的是写 PR 的人，不是模板本身）。
    // 因此这条断言不为「把模板小节改名」放行：改名要连模板与机检一起改，不能只改一边。
    const report = prBodyLayerReport(block)
    expect(report.missing, `正文模板缺层：${report.missing.join(' / ')}`).toEqual([])
    expect(report.order, `三层顺序不对（实际 ${report.order.join(' → ')}）`).toEqual([...PR_BODY_LAYERS])

    // 契约原文必须交代「小节名不限」（否则名字一变就成硬约束）与「缺一层即不合格」。
    expect(skillText, '没写明「小节名不限」').toMatch(/小节名不限/)
    expect(skillText, '没写明「缺一层即不合格」').toMatch(/缺一层[^。]{0,12}不合格/)

    // 防空转之一：从模板里删掉一层语义本身，三层检查必须报缺——这条样本动的是「检查」，
    // 不是「定位」，所以不会因为改小节名而失真。
    expect(
      prBodyLayerReport(block.replaceAll('怎么验', '验收方式')).missing,
      '删掉一层语义后仍判「齐」，说明三层检查空转',
    ).toEqual(['怎么验'])

    // 防空转之二：把首层挪到最后，顺序断言必须判得出来。
    const layerLines = block.split('\n')
    const moved = [...layerLines.filter((line) => !line.includes(PR_BODY_LAYERS[0])), ...layerLines.filter((line) => line.includes(PR_BODY_LAYERS[0]))]
    expect(
      prBodyLayerReport(moved.join('\n')).order,
      '把首层挪到最后仍判「顺序正确」，说明顺序断言空转',
    ).not.toEqual([...PR_BODY_LAYERS])
  })
})

describe('3. Developer 交付口径', () => {
  it('Developer prefix 的转 ready 是正向触发，回执四要素各有内容', () => {
    const prefixes = collectPrefixes(parse(readFileSync(PATCH_FILE, 'utf8')) as unknown)
    expect(prefixes.length, 'cordis.patch.yml 里一个 persona prefix 都没解析出来').toBeGreaterThan(0)

    const developerPrefixes = prefixes.filter((prefix) => prefix.includes('你是 Developer 子 agent'))
    expect(developerPrefixes, 'cordis.patch.yml 里定位不到唯一的 Developer prefix').toHaveLength(1)
    const prefix = developerPrefixes[0] as string
    expect(prefix.trim().length, 'Developer prefix 是空的').toBeGreaterThan(0)

    // 正向触发结构：同一段里「验收通过」与 gh pr ready 共现（只要存在性断言的话，
    // 把整句反写成「禁止转 ready」仍然全绿）。
    const paragraphs = prefix.split(/\n\s*\n/).filter((paragraph) => paragraph.trim().length > 0)
    expect(paragraphs.length, 'Developer prefix 段落为空').toBeGreaterThan(0)
    const readyParagraphs = paragraphs.filter((paragraph) => /gh pr ready/.test(paragraph))
    expect(readyParagraphs.length, 'Developer prefix 里没有 gh pr ready 的用法段').toBeGreaterThan(0)
    expect(
      readyParagraphs.some((paragraph) => paragraph.includes('验收通过')),
      'gh pr ready 与「验收通过」不在同一段：转 ready 的触发条件没写在一起',
    ).toBe(true)

    // 否定式守卫：「不要 / 禁止 / 不许」紧邻转 ready = 把准入写成了禁令。
    for (const needle of READY_NEEDLES) {
      const negated = negatedReadyMentions(prefix, needle)
      expect(negated, `转 ready 被写成了否定式：${negated.join(' | ')}`).toEqual([])
    }
    // 四条定盘样本（内存样本，不落盘）：两条必红、两条必绿。
    // 必红 ①：紧邻否定 + 句子里的「验收通过后」——以前被豁免吞掉，现在必须先判红。
    expect(
      negatedReadyMentions('验收通过后禁止执行 gh pr ready，保持 draft。', /gh pr ready/).length,
      '「验收通过后禁止执行 gh pr ready」没判出来：豁免词表又跑到否定判定前面去了',
    ).toBeGreaterThan(0)
    // 必红 ②：否定词离 needle 十几个字（同句、needle 前方），靠远距离强否定的兜底规则判红。
    expect(
      negatedReadyMentions('禁止：由 Developer 自行执行 gh pr ready。', /gh pr ready/).length,
      '「禁止：由 Developer 自行执行 gh pr ready」没判出来：远距离强否定兜底没生效',
    ).toBeGreaterThan(0)
    // 必绿 ①：正向搭配，没有否定词。
    expect(
      negatedReadyMentions('验收通过后由 Developer 执行 gh pr ready', /gh pr ready/),
      '正向句被误判成否定式',
    ).toEqual([])
    // 必绿 ②：否定词离 needle 很远、只是提醒别漏步骤——上一轮修掉的误红不能回退。
    expect(
      negatedReadyMentions('不要漏掉这一步：这条是转 ready 的唯一触发，看到 Tester PASS 就转。', /转\s*ready/),
      '正当的长句又被误判成否定式（窗口或豁免顺序回退了）',
    ).toEqual([])
    // 附加回归样本：整句反写与紧贴否定都要红（换关键字 / 换主语不能绕过）。
    expect(
      negatedReadyMentions('禁止转 ready：验收通过也不许执行 gh pr ready，看到 Tester PASS 保持 draft。', /gh pr ready/).length,
      '否定式守卫对整句反写样本没命中，这条断言会空转',
    ).toBeGreaterThan(0)
    expect(
      negatedReadyMentions('审查完不要执行 gh pr ready，保持 draft。', /gh pr ready/).length,
      '紧贴 needle 的否定式没判出来',
    ).toBeGreaterThan(0)

    // 回执四要素：只取回执那一段，避免「风险」等词散落在别处造成误判。
    const receipt = sliceBetween(prefix, '回执凑齐四要素', '另（取证手法')
    expect(receipt, '回执四要素那一段定位不到（锚点句变了？）').not.toBeNull()
    const receiptText = receipt as string
    expect(receiptText.trim().length, '回执四要素那段是空的').toBeGreaterThan(0)
    expect(receiptProblems(receiptText), '回执四要素不齐或缺内容').toEqual([])

    // 允许非要素条目：多写一条「过程」不该判不合格。
    expect(
      receiptProblems(`${receiptText}\n                - 过程：见会话回执\n`),
      '多一条非要素条目被误判成不合格',
    ).toEqual([])
    // 防空转：把某条的內容关键词拿掉，必须判出问题（证明「只有标签」拦得住）。
    expect(
      receiptProblems(receiptText.replace('残余风险与回滚口径', '见上')),
      '要素只剩标签时仍然合格，说明四要素只查了标签',
    ).toHaveLength(1)

    // 防空转：定位到的确实是 Developer 那一段，而不是把三段 prefix 串在一起——
    // 串起来的话「四要素」「gh pr ready」可能来自 Tester / Reviewer。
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

    // 「没抽到编号」与「编号不连续」分开报：前者是编号形态变了，后者是真有字段被删 / 加。
    const numbers = extractFieldNumbers(block)
    expect(numbers.length, '模板块里一个字段号都没抽到（编号形态可能变了）').toBeGreaterThan(0)
    expect(numbers, `模板字段号不是 1–11 连续：${numbers.join(',')}`).toEqual([...DISPATCH_FIELD_NUMBERS])

    // 防空转之一：整体缩进 2 格仍应抽得到（模板被挪进列表项时不会假红）。
    expect(
      extractFieldNumbers(block.split('\n').map((line) => `  ${line}`).join('\n')),
      '模板块整体缩进后抽不到字段号',
    ).toEqual([...DISPATCH_FIELD_NUMBERS])

    // 防空转之二：多塞一个「12.」，抽取函数必须看得见。
    expect(extractFieldNumbers(`${block}\n12. 越界字段`)).toEqual([...DISPATCH_FIELD_NUMBERS, 12])

    expect(contractText, '派发契约里还有「第 12 项」残留').not.toMatch(/第\s*12\s*项/)
    expect(contractText, '派发契约里还有 §2.3 残留').not.toMatch(/§\s*2\.3/)
  })
})

describe('5. 全仓反向断言', () => {
  it('skills / 人设 / 配置零命中能力指令指纹（正则口径，含注释行）', () => {
    const corpus = reverseCorpus()
    expect(corpus.length, '扫描面为空：路径写错或目录读不到').toBeGreaterThan(0)

    // 防空转之一：范围必须真的覆盖到每类文件（少一类就等于少一道检查）。
    const rels = corpus.map((entry) => entry.rel)
    // 用常量拼出来，而不是再写一遍路径字面量：路径改了这里跟着改，不会两处漂移。
    for (const expected of [rel(LEADER_PERSONA), rel(PATCH_FILE), 'AGENTS.md', 'README.md']) {
      expect(rels, `扫描面缺 ${expected}`).toContain(expected)
    }
    expect(rels.filter((file) => file.startsWith('skills/')).length).toBeGreaterThan(10)

    // 防空转之二：每份文件都得有内容，总字符数有下限（读空、只读到 frontmatter 都要先红）。
    for (const entry of corpus) {
      expect(entry.text.trim().length, `${entry.rel} 是空的`).toBeGreaterThan(0)
    }
    const totalChars = corpus.reduce((sum, entry) => sum + entry.text.length, 0)
    expect(totalChars, `扫描面只有 ${totalChars} 字符，明显没读到正文`).toBeGreaterThan(100_000)

    // 防空转之三：禁列自身不许被削——指纹集与独立写出的期望值集必须逐值相等
    // （派生期望会跟着被删的数组一起缩水，删掉一行仍然全绿）。
    expect(
      CAPABILITY_INSTRUCTION_FINGERPRINTS.map((fingerprint) => fingerprint.value).sort(),
      '回流指纹集与期望值集不一致：缺项会让对应反向断言静默失明',
    ).toEqual([...CAPABILITY_INSTRUCTION_EXPECTED_VALUES].sort())

    // 防空转之四：每条指纹的变体都要命中，插字 / 无分隔符的样本必须不命中。
    // 字段类还要认「名字被拆开」的写法（`SKILL TOOL：` / `SKILL-TOOL=`）：拆开仍是同一个锚点。
    for (const fingerprint of CAPABILITY_INSTRUCTION_FINGERPRINTS) {
      const spaced = fingerprint.value.split('_').join(' ')
      const dashed = fingerprint.value.split('_').join('-')
      const variants =
        fingerprint.kind === '字段'
          ? [
              `${fingerprint.value}=node-ts`,
              `${fingerprint.value}:node-ts`,
              `${fingerprint.value}：node-ts`,
              `${fingerprint.value} ： node-ts`,
              `${fingerprint.value}\t= node-ts`,
              `${spaced}：缺省也要声明`,
              `${dashed}=node-ts`,
            ]
          : [
              fingerprint.value,
              [...fingerprint.value].join(' '),
              [...fingerprint.value].join('  '),
            ]
      for (const variant of variants) {
        expect(fingerprint.hit(variant), `指纹 ${fingerprint.value} 没命中变体「${variant}」`).toBe(true)
      }
      const miss =
        fingerprint.kind === '字段'
          ? `这段只提到 ${fingerprint.value} 这个词，没有分隔符`
          : [...fingerprint.value].join('的')
      expect(fingerprint.hit(miss), `指纹 ${fingerprint.value} 误命中了无关文本「${miss}」`).toBe(false)
    }

    // 防空转之五（左边界）：别人的字段名不算回流——`PREF：` / `MYSKILL=` / `TASK_STACK：` 都带着
    // 相邻的字母或下划线，与 `stackNamePattern` 同口径必须判不中。
    const foreignFields: ReadonlyArray<readonly [string, string]> = [
      ['PREF：node-ts', 'REF'],
      ['MYSKILL=x', 'SKILL'],
      ['TASK_STACK：x', 'STACK'],
    ]
    for (const [foreign, owner] of foreignFields) {
      const fingerprint = CAPABILITY_INSTRUCTION_FINGERPRINTS.find((entry) => entry.value === owner)
      expect(fingerprint, `回流指纹里没有 ${owner}`).toBeDefined()
      expect((fingerprint as CapabilityFingerprint).hit(foreign), `${owner} 误命中了别人的字段名「${foreign}」`).toBe(
        false,
      )
    }

    // 禁列边界：「栈 skill」是正当用法的名字，不在指纹表里，也不会被现有指纹命中
    // （不给它加搭配守卫——AGENTS.md 有「栈 skill 的『## 检测信号』必须是首节」这类正当治理句）。
    expect(
      CAPABILITY_INSTRUCTION_FINGERPRINTS.map((fingerprint) => fingerprint.value),
      '「栈 skill」不该进禁列',
    ).not.toContain('栈 skill')
    const legitSample = '读对应栈 skill 的评审要点；AGENTS.md：栈 skill 的『## 检测信号』必须是首节'
    for (const fingerprint of CAPABILITY_INSTRUCTION_FINGERPRINTS) {
      expect(fingerprint.hit(legitSample), `「栈 skill」的正当用法被 ${fingerprint.value} 误命中`).toBe(false)
    }
    // 正向对照：这批文件里「栈 skill」大量存在，说明读到的是真正文而不是空壳。
    const legitHits = corpus.reduce((sum, entry) => sum + entry.text.split('栈 skill').length - 1, 0)
    expect(legitHits, '扫描面里一个「栈 skill」都没有，说明读的不是这批文件').toBeGreaterThan(0)

    const hits = corpus.flatMap((entry) => findCapabilityTokens(entry, CAPABILITY_INSTRUCTION_FINGERPRINTS))
    expect(hits, `能力指令回流：${hits.join(' | ')}`).toEqual([])
  })
})
