import { For } from 'solid-js'
import { API_INDEPENDENT_TOOLS_HEADING } from '../../constants/maintenance'
import { API_INDEPENDENT_TOOL_LINKS } from '../../constants/tools'
import { SelectableCardLink } from '../common/SelectableCardButton'
import { ToolCardIcon } from '../common/ToolCardIcon'

const API_INDEPENDENT_TOOLS_HEADING_ID = 'api-independent-tools-heading'

/**
 * メンテナンス中・API接続不能時も利用できるツールへのリンク一覧を表示する。
 *
 * @returns 見出しとツールカードを含むセクション。
 */
const ApiIndependentToolLinks = () => (
  <section class="flex flex-col gap-3 text-left" aria-labelledby={API_INDEPENDENT_TOOLS_HEADING_ID}>
    <h2 id={API_INDEPENDENT_TOOLS_HEADING_ID} class="text-lg font-semibold">
      {API_INDEPENDENT_TOOLS_HEADING}
    </h2>
    <For each={API_INDEPENDENT_TOOL_LINKS}>
      {(tool) => (
        <SelectableCardLink
          href={tool.href}
          class="min-h-24 items-center font-sans"
          icon={
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-surface-muted">
              <ToolCardIcon icon={tool.icon} />
            </span>
          }
          title={tool.title}
          titleClass="text-base"
          description={tool.description}
        />
      )}
    </For>
  </section>
)

export default ApiIndependentToolLinks
