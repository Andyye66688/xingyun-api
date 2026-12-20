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
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  ArrowRight,
  Database,
  FolderGit2,
  Image as ImageIcon,
  LifeBuoy,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { PublicLayout } from '@/components/layout'
import { RichContent } from '@/components/rich-content'
import { Skeleton } from '@/components/ui/skeleton'
import { useStatus } from '@/hooks/use-status'
import { isHttpUrl, isLikelyHtml } from '@/lib/content-format'
import { requireServerSuccess } from '@/lib/server-error-message'

import { getAboutContent } from './api'

function EmptyAboutState() {
  const { t } = useTranslation()
  const { status } = useStatus()
  const currentYear = new Date().getFullYear()
  const brandName = (status?.system_name as string | undefined) || 'New API'
  const docsUrl =
    (status?.docs_link as string | undefined) || 'https://docs.newapi.pro'

  return (
    <div className='mx-auto max-w-6xl px-4 py-8 md:px-6'>
      {/* Hero banner */}
      <section className='relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#0b1222] via-[#101b33] to-[#0b2b36] px-6 py-10 text-white shadow-xl sm:px-10 sm:py-14'>
        <div
          aria-hidden
          className='pointer-events-none absolute -top-24 right-[-8%] h-72 w-72 rounded-full bg-emerald-400/25 blur-3xl'
        />
        <div
          aria-hidden
          className='pointer-events-none absolute top-10 right-16 h-56 w-56 rounded-full bg-sky-400/20 blur-3xl'
        />
        <div
          aria-hidden
          className='pointer-events-none absolute -bottom-20 left-[-5%] h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl'
        />

        <div className='relative z-10 max-w-2xl'>
          <div className='hh-sec-eyebrow text-white/70'>
            — ABOUT {brandName.toUpperCase()}
          </div>
          <h1 className='mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl'>
            {brandName}
          </h1>
          <p className='mt-1 text-lg font-medium text-zinc-200/90'>
            统一接入模型，释放无限可能。
          </p>
          <p className='mt-4 max-w-xl text-sm leading-7 text-zinc-300/85 sm:text-[15px]'>
            开发者可以通过统一的 API 接入对话、图像、视频与音频模型，在控制台查看调用量与费用；创作者可以在生图 /
            视频工作台上传素材、生成作品并直接下载成片。
          </p>
          <div className='mt-6 flex flex-wrap items-center gap-3'>
            <Link
              to='/pricing'
              className='inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-5 text-sm font-semibold text-zinc-950 shadow transition hover:-translate-y-0.5 hover:bg-zinc-100'
            >
              <span>查看模型与价格</span>
              <ArrowRight className='size-4' />
            </Link>
            <a
              href='https://github.com/QuantumNous/new-api'
              target='_blank'
              rel='noopener noreferrer'
              className='inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/20'
            >
              <FolderGit2 className='size-4' />
              <span>项目仓库</span>
            </a>
          </div>
        </div>
      </section>

      {/* Quick entry cards */}
      <div className='mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3'>
        <Link
          to='/pricing'
          className='group border-border/75 bg-card/75 hover:border-primary/35 flex flex-col gap-2.5 rounded-2xl border p-5 transition'
        >
          <div className='flex items-center justify-between'>
            <span className='inline-flex size-9 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-500'>
              <Database className='size-4.5' />
            </span>
            <ArrowRight className='text-muted-foreground size-4 transition group-hover:translate-x-0.5 group-hover:text-foreground' />
          </div>
          <div className='font-semibold'>模型广场</div>
          <p className='text-muted-foreground text-xs leading-5'>
            比较各模型的输入要求、调用参数与计费方式。
          </p>
        </Link>

        {docsUrl.startsWith('http') ? (
          <a
            href={docsUrl}
            target='_blank'
            rel='noopener noreferrer'
            className='group border-border/75 bg-card/75 hover:border-primary/35 flex flex-col gap-2.5 rounded-2xl border p-5 transition'
          >
            <div className='flex items-center justify-between'>
              <span className='inline-flex size-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500'>
                <LifeBuoy className='size-4.5' />
              </span>
              <ArrowRight className='text-muted-foreground size-4 transition group-hover:translate-x-0.5 group-hover:text-foreground' />
            </div>
            <div className='font-semibold'>API 接入教程</div>
            <p className='text-muted-foreground text-xs leading-5'>
              创建密钥、配置接口地址，按示例发起第一次请求。
            </p>
          </a>
        ) : (
          <Link
            to={docsUrl}
            className='group border-border/75 bg-card/75 hover:border-primary/35 flex flex-col gap-2.5 rounded-2xl border p-5 transition'
          >
            <div className='flex items-center justify-between'>
              <span className='inline-flex size-9 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500'>
                <LifeBuoy className='size-4.5' />
              </span>
              <ArrowRight className='text-muted-foreground size-4 transition group-hover:translate-x-0.5 group-hover:text-foreground' />
            </div>
            <div className='font-semibold'>API 接入教程</div>
            <p className='text-muted-foreground text-xs leading-5'>
              创建密钥、配置接口地址，按示例发起第一次请求。
            </p>
          </Link>
        )}

        <Link
          to='/image-studio'
          className='group border-border/75 bg-card/75 hover:border-primary/35 flex flex-col gap-2.5 rounded-2xl border p-5 transition'
        >
          <div className='flex items-center justify-between'>
            <span className='inline-flex size-9 items-center justify-center rounded-xl bg-rose-500/10 text-rose-500'>
              <ImageIcon className='size-4.5' />
            </span>
            <ArrowRight className='text-muted-foreground size-4 transition group-hover:translate-x-0.5 group-hover:text-foreground' />
          </div>
          <div className='font-semibold'>创意工坊</div>
          <p className='text-muted-foreground text-xs leading-5'>
            在生图 / 视频工作台上传素材、生成作品，提交前可预览报价。
          </p>
        </Link>
      </div>

      {/* Project info panel */}
      <div className='border-border/75 bg-card/75 mt-6 rounded-2xl border p-6'>
        <h2 className='text-base font-semibold'>{t('No About Content Set')}</h2>
        <p className='text-muted-foreground mt-1 text-sm leading-6'>
          {t(
            'The administrator has not configured any about content yet. You can set it in the settings page, supporting HTML or URL.'
          )}
        </p>
        <div className='mt-4 space-y-3 text-sm'>
          <p>
            {t('New API Project Repository:')}{' '}
            <a
              href='https://github.com/QuantumNous/new-api'
              target='_blank'
              rel='noopener noreferrer'
              className='text-primary hover:underline'
            >
              {t('https://github.com/QuantumNous/new-api')}
            </a>
          </p>
          <p className='text-muted-foreground'>
            <a
              href='https://github.com/QuantumNous/new-api'
              target='_blank'
              rel='noopener noreferrer'
              className='text-primary hover:underline'
            >
              {t('NewAPI')}
            </a>{' '}
            © {currentYear}{' '}
            <a
              href='https://github.com/QuantumNous'
              target='_blank'
              rel='noopener noreferrer'
              className='text-primary hover:underline'
            >
              {t('QuantumNous')}
            </a>{' '}
            {t('| Based on')}{' '}
            <a
              href='https://github.com/songquanpeng/one-api'
              target='_blank'
              rel='noopener noreferrer'
              className='text-primary hover:underline'
            >
              {t('One API')}
            </a>{' '}
            © 2023{' '}
            <a
              href='https://github.com/songquanpeng'
              target='_blank'
              rel='noopener noreferrer'
              className='text-primary hover:underline'
            >
              {t('JustSong')}
            </a>
          </p>
          <p className='text-muted-foreground'>
            {t('This project must be used in compliance with the')}{' '}
            <a
              href='https://github.com/QuantumNous/new-api/blob/main/LICENSE'
              target='_blank'
              rel='noopener noreferrer'
              className='text-primary hover:underline'
            >
              {t('AGPL v3.0 License')}
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  )
}

export function About() {
  const { t } = useTranslation()
  const { data, isLoading } = useQuery({
    queryKey: ['about-content'],
    queryFn: async () => requireServerSuccess(await getAboutContent()),
  })

  const rawContent = data?.data?.trim() ?? ''
  const hasContent = rawContent.length > 0
  const isUrl = hasContent && isHttpUrl(rawContent)
  const contentIsHtml = hasContent && isLikelyHtml(rawContent)

  if (isLoading) {
    return (
      <PublicLayout>
        <div className='mx-auto flex max-w-4xl flex-col gap-4 py-12'>
          <Skeleton className='h-8 w-[45%]' />
          <Skeleton className='h-4 w-full' />
          <Skeleton className='h-4 w-[90%]' />
          <Skeleton className='h-4 w-[80%]' />
        </div>
      </PublicLayout>
    )
  }

  if (!hasContent) {
    return (
      <PublicLayout>
        <EmptyAboutState />
      </PublicLayout>
    )
  }

  if (isUrl) {
    return (
      <PublicLayout showMainContainer={false}>
        <iframe
          src={rawContent}
          className='h-[calc(100vh-3.5rem)] w-full border-0'
          title={t('About')}
          sandbox='allow-forms allow-popups allow-popups-to-escape-sandbox allow-scripts'
        />
      </PublicLayout>
    )
  }

  if (contentIsHtml) {
    return (
      <PublicLayout showMainContainer={false}>
        <RichContent
          mode='html'
          htmlVariant='isolated'
          content={rawContent}
          className='prose-neutral dark:prose-invert max-w-none'
        />
      </PublicLayout>
    )
  }

  return (
    <PublicLayout>
      <div className='mx-auto max-w-6xl px-4 py-8'>
        <RichContent
          mode='markdown'
          content={rawContent}
          className='prose-neutral dark:prose-invert max-w-none'
        />
      </div>
    </PublicLayout>
  )
}
