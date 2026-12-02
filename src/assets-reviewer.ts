/**
 * `dev-assets-reviewer`：Reviewer preset 的角色资产（4 个领域 Skill）。
 *
 * 评审类技能面：环境、评审策略（栈检测 → references）、角色细则、自审技能（引用式共用）。
 * 由 `preset-dev-reviewer.plugins` 首项挂载，注册进该 preset 的 scope 层。
 */
import { createAssetsPlugin, pickSkills, REVIEWER_SKILLS } from './assets.js'

/** 插件唯一标识（必须与 `cordis.patch.yml` 中的 `dev-assets-reviewer` 一致）。 */
export const name = 'dev-assets-reviewer'

/** 不声明注入：Skill 注册走非严格探测，服务缺失时降级为 warn。 */
export const inject: string[] = []

const plugin = createAssetsPlugin(name, pickSkills(REVIEWER_SKILLS))

/** 插件装配入口。 */
export const apply = plugin.apply
