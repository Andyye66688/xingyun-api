/*
 * Manual Delivery Queue Center Dialog — dedicated queue inspired by ai-hub-studio.
 */
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Clock, Copy, ExternalLink, Loader2, Upload } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Dialog } from '@/components/dialog'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard'
import { formatLogQuota, formatTimestampToDate } from '@/lib/format'

import { getAllTaskLogs } from '../../api'
import type { TaskLog } from '../../types'
import { ManualFulfillDialog } from './manual-fulfill-dialog'

interface ManualQueueDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type QueueFilter = 'pending' | 'SUCCESS' | 'FAILURE' | 'all'

function getQueueStatusBadge(status: string): {
  label: string
  variant: 'green' | 'red' | 'amber'
} {
  if (status === 'SUCCESS') return { label: '已交付', variant: 'green' }
  if (status === 'FAILURE') return { label: '已退单', variant: 'red' }
  return { label: '待交付', variant: 'amber' }
}

export function ManualQueueDialog({ open, onOpenChange }: ManualQueueDialogProps) {
  const { copyToClipboard } = useCopyToClipboard()
  const [filter, setFilter] = useState<QueueFilter>('pending')
  const [activeLog, setActiveLog] = useState<TaskLog | null>(null)

  const listQuery = useQuery({
    queryKey: ['manual-queue-list', filter],
    queryFn: async () => {
      const nowSec = Math.floor(Date.now() / 1000)
      const res = await getAllTaskLogs({
        p: 1,
        page_size: 50,
        platform: 'manual_image',
        status: filter === 'SUCCESS' || filter === 'FAILURE' ? filter : '',
        start_timestamp: nowSec - 90 * 86400,
        end_timestamp: nowSec + 3600,
      })
      const items = (res.data?.items ?? []) as TaskLog[]
      if (filter === 'pending') {
        return items.filter(
          (item) => item.status !== 'SUCCESS' && item.status !== 'FAILURE'
        )
      }
      return items
    },
    enabled: open,
    refetchInterval: open ? 10_000 : false,
  })

  const items = listQuery.data ?? []

  const renderQueueList = () => {
    if (listQuery.isLoading) {
      return (
        <div className='text-muted-foreground flex items-center justify-center gap-2 py-12 text-xs'>
          <Loader2 className='size-4 animate-spin' /> 加载人工交付队列...
        </div>
      )
    }
    if (items.length === 0) {
      return (
        <div className='text-muted-foreground rounded-xl border border-dashed py-12 text-center text-xs'>
          {filter === 'pending'
            ? '暂无待交付的人工单，已全部处理完毕！'
            : '当前筛选下没有人工交付记录'}
        </div>
      )
    }
    return (
      <div className='max-h-[60vh] space-y-2.5 overflow-y-auto pr-1'>
        {items.map((item) => {
          const pending =
            item.status !== 'SUCCESS' && item.status !== 'FAILURE'
          const statusBadge = getQueueStatusBadge(item.status)
          const promptText = item.properties?.input || ''
          return (
            <div
              key={item.task_id}
              className='bg-card flex flex-col gap-2.5 rounded-xl border p-3.5 sm:flex-row sm:items-start sm:justify-between'
            >
              <div className='min-w-0 flex-1 space-y-1.5'>
                <div className='flex flex-wrap items-center gap-2'>
                  <span className='text-xs font-semibold'>
                    {item.username || `用户 #${item.user_id}`}
                  </span>
                  <StatusBadge
                    label={item.properties?.origin_model_name || 'Image'}
                    variant='blue'
                    size='sm'
                  />
                  <StatusBadge
                    label={statusBadge.label}
                    variant={statusBadge.variant}
                    size='sm'
                  />
                  <span className='text-muted-foreground font-mono text-[11px]'>
                    {formatLogQuota(item.quota)}
                  </span>
                  <span className='text-muted-foreground text-[11px]'>
                    {formatTimestampToDate(item.submit_time, 'seconds')}
                  </span>
                </div>

                <p className='text-foreground/90 line-clamp-2 text-xs leading-relaxed break-words'>
                  {promptText || '（无提示词）'}
                </p>

                {item.fail_reason ? (
                  <p className='text-xs text-red-600 dark:text-red-400'>
                    说明：{item.fail_reason}
                  </p>
                ) : null}
              </div>

              <div className='flex shrink-0 flex-wrap items-center gap-1.5'>
                {promptText ? (
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    className='h-7 gap-1 px-2.5 text-xs'
                    onClick={() => {
                      void copyToClipboard(promptText)
                      toast.success('已复制提示词')
                    }}
                  >
                    <Copy className='size-3' />
                    复制
                  </Button>
                ) : null}
                <Button
                  type='button'
                  size='sm'
                  variant={pending ? 'default' : 'outline'}
                  className='h-7 gap-1 px-2.5 text-xs'
                  onClick={() => setActiveLog(item)}
                >
                  {pending ? (
                    <>
                      <Upload className='size-3' />
                      上传成片 / 退单
                    </>
                  ) : (
                    <>
                      {item.status === 'SUCCESS' ? (
                        <CheckCircle2 className='size-3 text-emerald-500' />
                      ) : (
                        <Clock className='size-3' />
                      )}
                      {item.status === 'SUCCESS' ? '查看成片' : '订单详情'}
                    </>
                  )}
                </Button>
                <a
                  href={`/api/task/${encodeURIComponent(item.task_id)}/manual_detail`}
                  target='_blank'
                  rel='noreferrer'
                  className='sr-only'
                >
                  <ExternalLink className='size-3' />
                </a>
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        contentClassName='sm:max-w-4xl'
        title='人工交付生图接单中心'
        description='查看客户下单的提示词与参考图，上传高清成片交付或一键退单全额退款'
      >
        <div className='space-y-3'>
          <div className='flex flex-wrap items-center gap-2'>
            {(
              [
                ['pending', '待交付'],
                ['SUCCESS', '已交付'],
                ['FAILURE', '已退单'],
                ['all', '全部记录'],
              ] as const
            ).map(([key, label]) => (
              <Button
                key={key}
                type='button'
                size='sm'
                variant={filter === key ? 'default' : 'outline'}
                onClick={() => setFilter(key)}
                className='h-7 text-xs'
              >
                {label}
              </Button>
            ))}
            <div className='ml-auto'>
              <Button
                type='button'
                size='sm'
                variant='outline'
                onClick={() => void listQuery.refetch()}
                className='h-7 text-xs'
              >
                刷新列表
              </Button>
            </div>
          </div>

          {renderQueueList()}
        </div>
      </Dialog>

      <ManualFulfillDialog
        log={activeLog}
        open={Boolean(activeLog)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setActiveLog(null)
        }}
        onCompleted={() => {
          void listQuery.refetch()
        }}
      />
    </>
  )
}
