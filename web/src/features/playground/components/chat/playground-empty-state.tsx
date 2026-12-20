/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import {
  BarChart3,
  Code2,
  FileText,
  Film,
  Lightbulb,
  Sparkles,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'

import { useAuthStore } from '@/stores/auth-store'

type PlaygroundEmptyStateProps = {
  onSelectPrompt: (prompt: string) => void
  composerSlot?: ReactNode
}

const AGENT_STARTERS = [
  {
    icon: Lightbulb,
    title: '策划一场新品发布',
    preview: '目标人群、核心卖点、渠道组合与 30 天推广节奏方案',
    prompt:
      '我们要发布一款智能创作平台，帮我写一份上市推广方案：包含目标人群、核心卖点、渠道组合和 30 天节奏规划。',
  },
  {
    icon: Sparkles,
    title: '改写成小红书爆款',
    preview: '生成 5 个高点击标题、正文分段与热门标签建议',
    prompt:
      '帮我把产品介绍改写成小红书种草笔记，给出 5 个高点击标题、清晰正文分段与标签建议：\n',
  },
  {
    icon: Film,
    title: '拆解短视频分镜脚本',
    preview: '输出 30 秒电影感运镜提示词，可直接投给 AI 视频台',
    prompt:
      '帮我把“雨夜都市赛博机车追逐”写成 30 秒短视频分镜脚本，含镜号、景别、运镜方式与 AI 视频提示词。',
  },
  {
    icon: BarChart3,
    title: '商业与定价分析',
    preview: '拆解成本结构、毛利率空间与阶梯套餐策略',
    prompt:
      '帮我分析 AI 聚合 API 平台的阶梯会员与按量计费组合方案，如何在保持竞争力的同时稳定留存 30% 毛利？',
  },
  {
    icon: FileText,
    title: '长文深度总结提炼',
    preview: '快速提炼关键结论、待办清单与风险项',
    prompt:
      '请把接下来的会议纪要/长文精炼成 3 句话执行摘要、核心结论列表和可落地行动项：\n',
  },
  {
    icon: Code2,
    title: '写一段高效脚本代码',
    preview: '自动处理文件批量清洗、API 调用与异常重试',
    prompt:
      '用 Python 写一段简洁脚本：并发调用兼容 OpenAI 的接口，自带指数退避重试与 JSON 结果导出。',
  },
] as const

function getChineseGreeting(): string {
  const h = new Date().getHours()
  if (h < 5) return '夜深了'
  if (h < 11) return '早上好'
  if (h < 13) return '中午好'
  if (h < 18) return '下午好'
  return '晚上好'
}

export function PlaygroundEmptyState({
  onSelectPrompt,
  composerSlot,
}: PlaygroundEmptyStateProps) {
  const user = useAuthStore((s) => s.auth.user)
  const [jumping, setJumping] = useState(false)
  const username = user?.display_name || user?.username

  const handleBotClick = () => {
    setJumping(false)
    window.requestAnimationFrame(() => setJumping(true))
  }

  return (
    <div className='mx-auto w-full max-w-[780px] px-4 pt-[clamp(24px,8vh,88px)] pb-12'>
      <div className='ag-hero mb-6 pt-0 pb-0'>
        <div
          className={`ag-botw ${jumping ? 'is-jump' : ''}`}
          onClick={handleBotClick}
          onAnimationEnd={() => setJumping(false)}
          role='img'
          aria-label='Agent 智能助手'
          title='点我打个招呼'
        >
          <div className='ag-bot-float'>
            <div className='ag-bot'>
              <i className='ag-bot-gloss' />
              <div className='ag-bot-face'>
                <span className='ag-bot-eye l' />
                <span className='ag-bot-eye r' />
                <span className='ag-bot-mouth' />
              </div>
            </div>
          </div>
          <div className='ag-bot-shadow' />
        </div>

        <div className='ag-hello'>
          {getChineseGreeting()}
          {username ? `，${username}` : ''}
        </div>
        <h1>今天想让 Agent 完成什么？</h1>
        <p>
          支持多模型直连、专家技能切换、思考强度实时调节与图片/文档多模态分析
        </p>
      </div>

      {composerSlot ? <div className='mb-7'>{composerSlot}</div> : null}

      <div className='ag-starters mt-2'>
        <div className='ag-starters-cap'>试试这样开始</div>
        <div className='ag-starter-grid'>
          {AGENT_STARTERS.map(({ icon: Icon, title, preview, prompt }) => (
            <button
              type='button'
              key={title}
              className='ag-starter'
              onClick={() => onSelectPrompt(prompt)}
            >
              <span className='ag-starter-ic'>
                <Icon className='size-4' />
              </span>
              <span className='ag-starter-tx'>
                <strong>{title}</strong>
                <em>{preview}</em>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
