/*
 * Manual Image Fulfillment Dialog — inspect prompt, reference assets, upload finished renders, or refund.
 */
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CheckCircle2,
  Copy,
  ExternalLink,
  ImagePlus,
  Loader2,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react'
import { useState, type ChangeEvent } from 'react'
import { toast } from 'sonner'

import { Dialog } from '@/components/dialog'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard'
import { formatLogQuota, formatTimestampToDate } from '@/lib/format'

import {
  fulfillManualImageTask,
  getManualImageTaskDetail,
  refundManualImageTask,
} from '../../api'
import type { TaskLog } from '../../types'

interface ManualFulfillDialogProps {
  log: TaskLog | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onCompleted?: () => void
}

function getManualStatusMeta(status: string): {
  label: string
  variant: 'green' | 'red' | 'amber'
} {
  if (status === 'SUCCESS') return { label: '已交付', variant: 'green' }
  if (status === 'FAILURE') return { label: '已退单', variant: 'red' }
  return { label: '待交付', variant: 'amber' }
}

export function ManualFulfillDialog({
  log,
  open,
  onOpenChange,
  onCompleted,
}: ManualFulfillDialogProps) {
  const queryClient = useQueryClient()
  const { copyToClipboard } = useCopyToClipboard()
  const [files, setFiles] = useState<File[]>([])
  const [note, setNote] = useState('')
  const [refundReason, setRefundReason] = useState(
    '当前人工队列繁忙，已为您取消订单并全额退还额度'
  )
  const [showRefundBox, setShowRefundBox] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [refunding, setRefunding] = useState(false)

  const taskId = log?.task_id ?? ''
  const detailQuery = useQuery({
    queryKey: ['manual-task-detail', taskId],
    queryFn: () => getManualImageTaskDetail(taskId),
    enabled: open && Boolean(taskId),
    staleTime: 10_000,
  })

  const detail = detailQuery.data?.detail
  const status = detailQuery.data?.status ?? log?.status ?? ''
  const isPending = status !== 'SUCCESS' && status !== 'FAILURE'
  const statusMeta = getManualStatusMeta(status)

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = [...(e.target.files ?? [])]
    if (selected.length > 0) {
      setFiles((prev) => [...prev, ...selected].slice(0, 8))
    }
    e.target.value = ''
  }

  const removeFileAt = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx))
  }

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['logs'] })
    void queryClient.invalidateQueries({ queryKey: ['manual-image-stats'] })
    void queryClient.invalidateQueries({
      queryKey: ['manual-task-detail', taskId],
    })
    onCompleted?.()
  }

  const handleFulfill = async () => {
    if (!taskId || files.length === 0) {
      toast.error('请至少选择一张制作好的成品图片')
      return
    }
    setSubmitting(true)
    try {
      const fd = new FormData()
      for (const f of files) {
        fd.append('files', f)
      }
      if (note.trim()) {
        fd.append('note', note.trim())
      }
      await fulfillManualImageTask(taskId, fd)
      toast.success('成片已上传并交付给用户！')
      setFiles([])
      setNote('')
      invalidateAll()
      onOpenChange(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '交付失败')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRefund = async () => {
    if (!taskId) return
    setRefunding(true)
    try {
      await refundManualImageTask(taskId, refundReason.trim())
      toast.success('订单已退单并全额退还用户额度')
      setShowRefundBox(false)
      invalidateAll()
      onOpenChange(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : '退单失败')
    } finally {
      setRefunding(false)
    }
  }

  const promptText = detail?.prompt || log?.properties?.input || ''
  let promptDisplay = promptText || '（无提示词）'
  if (detailQuery.isLoading && !promptText) {
    promptDisplay = '加载订单详情...'
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      contentClassName='sm:max-w-2xl'
      title={
        <div className='flex items-center gap-2'>
          <span>人工交付生图订单处理</span>
          {status ? (
            <StatusBadge
              label={statusMeta.label}
              variant={statusMeta.variant}
              size='sm'
            />
          ) : null}
        </div>
      }
    >
      <div className='space-y-4'>
        <div className='bg-muted/40 grid grid-cols-2 gap-2 rounded-lg border p-3 text-xs sm:grid-cols-4'>
          <div>
            <div className='text-muted-foreground'>会员用户</div>
            <div className='font-medium'>{log?.username || log?.user_id || '-'}</div>
          </div>
          <div>
            <div className='text-muted-foreground'>模型 / 规格</div>
            <div className='font-medium'>
              {detail?.model || log?.properties?.origin_model_name || '-'}
              {detail?.size ? ` · ${detail.size}` : ''}
            </div>
          </div>
          <div>
            <div className='text-muted-foreground'>张数 / 扣除额度</div>
            <div className='font-medium'>
              {detail?.n ?? 1} 张 · {formatLogQuota(log?.quota ?? 0)}
            </div>
          </div>
          <div>
            <div className='text-muted-foreground'>下单时间</div>
            <div className='font-mono'>
              {log?.submit_time ? formatTimestampToDate(log.submit_time, 'seconds') : '-'}
            </div>
          </div>
        </div>

        <div className='space-y-1.5'>
          <div className='flex items-center justify-between'>
            <Label className='text-xs font-semibold'>客人提示词 (Prompt)</Label>
            <Button
              type='button'
              variant='outline'
              size='sm'
              className='h-7 gap-1 px-2 text-xs'
              disabled={!promptText}
              onClick={() => {
                void copyToClipboard(promptText)
                toast.success('已复制提示词，可直接粘贴出图')
              }}
            >
              <Copy className='size-3' />
              复制提示词
            </Button>
          </div>
          <div className='bg-muted/25 max-h-36 overflow-y-auto rounded-lg border p-3 text-xs leading-relaxed break-words'>
            {detailQuery.isLoading && !promptText ? (
              <span className='text-muted-foreground flex items-center gap-1.5'>
                <Loader2 className='size-3.5 animate-spin' /> {promptDisplay}
              </span>
            ) : (
              promptDisplay
            )}
          </div>
        </div>

        {detail?.ref_urls && detail.ref_urls.length > 0 ? (
          <div className='space-y-1.5'>
            <Label className='text-xs font-semibold'>
              客人参考图 ({detail.ref_urls.length} 张)
            </Label>
            <div className='flex flex-wrap gap-2.5'>
              {detail.ref_urls.map((url, idx) => (
                <a
                  key={url}
                  href={url}
                  target='_blank'
                  rel='noreferrer'
                  className='group relative block h-20 w-20 overflow-hidden rounded-lg border'
                  title='点击在新标签查看原图'
                >
                  <img
                    src={url}
                    alt={`参考图 ${idx + 1}`}
                    className='h-full w-full object-cover transition group-hover:scale-105'
                  />
                  <span className='bg-black/60 text-white absolute right-1 bottom-1 inline-flex items-center rounded px-1 py-0.5 text-[10px]'>
                    <ExternalLink className='size-2.5' />
                  </span>
                </a>
              ))}
            </div>
          </div>
        ) : null}

        {detail?.result_urls && detail.result_urls.length > 0 ? (
          <div className='space-y-1.5'>
            <Label className='flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400'>
              <CheckCircle2 className='size-3.5' />
              已交付成片 ({detail.result_urls.length} 张)
            </Label>
            <div className='flex flex-wrap gap-2.5'>
              {detail.result_urls.map((url, idx) => (
                <a
                  key={url}
                  href={url}
                  target='_blank'
                  rel='noreferrer'
                  className='block h-24 w-24 overflow-hidden rounded-lg border border-emerald-500/30'
                >
                  <img
                    src={url}
                    alt={`成片 ${idx + 1}`}
                    className='h-full w-full object-cover'
                  />
                </a>
              ))}
            </div>
            {detail.note ? (
              <p className='text-muted-foreground text-xs'>交付备注：{detail.note}</p>
            ) : null}
          </div>
        ) : null}

        {status !== 'FAILURE' ? (
          <div className='space-y-3 rounded-xl border border-dashed p-3.5'>
            <div className='flex items-center justify-between gap-2'>
              <Label className='text-xs font-semibold'>
                {status === 'SUCCESS'
                  ? '重新上传覆盖成片（可选）'
                  : '上传制作好的高清成片 (PNG / JPG / WebP)'}
              </Label>
              <label className='bg-primary text-primary-foreground hover:bg-primary/90 inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium'>
                <ImagePlus className='size-3.5' />
                选择图片文件
                <input
                  type='file'
                  accept='image/png,image/jpeg,image/webp,image/gif'
                  multiple
                  className='hidden'
                  onChange={handleFileChange}
                />
              </label>
            </div>

            {files.length > 0 ? (
              <div className='flex flex-wrap gap-2.5'>
                {files.map((file, idx) => (
                  <div
                    key={`${file.name}-${file.size}-${file.lastModified}`}
                    className='bg-muted relative flex h-16 max-w-[160px] items-center gap-2 rounded-lg border px-2.5 text-xs'
                  >
                    <ImagePlus className='size-4 shrink-0 text-emerald-500' />
                    <span className='truncate'>{file.name}</span>
                    <button
                      type='button'
                      onClick={() => removeFileAt(idx)}
                      className='text-muted-foreground hover:text-red-500'
                      aria-label='移除文件'
                    >
                      <X className='size-3.5' />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className='text-muted-foreground text-xs'>
                未选择文件，点击右上角「选择图片文件」支持一次上传多张（最多 8 张）。
              </div>
            )}

            <div className='space-y-1'>
              <Label htmlFor='manual-deliver-note' className='text-xs'>
                交付备注（选填）
              </Label>
              <Input
                id='manual-deliver-note'
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder='例如：已按原比例 4K 精修交付'
                className='h-8 text-xs'
              />
            </div>

            <div className='flex flex-wrap items-center justify-between gap-2 pt-1'>
              <Button
                type='button'
                disabled={submitting || files.length === 0}
                onClick={handleFulfill}
                className='gap-1.5'
              >
                {submitting ? (
                  <Loader2 className='size-3.5 animate-spin' />
                ) : (
                  <Upload className='size-3.5' />
                )}
                确认上传并立即交付给客人
              </Button>

              {isPending ? (
                <Button
                  type='button'
                  variant='destructive'
                  size='sm'
                  onClick={() => setShowRefundBox((v) => !v)}
                  className='gap-1.5'
                >
                  <RotateCcw className='size-3.5' />
                  退单并全额退额
                </Button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className='rounded-lg border border-red-500/30 bg-red-500/8 p-3 text-xs text-red-700 dark:text-red-300'>
            订单已退单并退还额度：
            {detailQuery.data?.fail_reason || log?.fail_reason || '已退单'}
          </div>
        )}

        {showRefundBox && isPending ? (
          <div className='space-y-2 rounded-lg border border-red-500/30 bg-red-500/5 p-3'>
            <Label className='text-xs font-medium text-red-700 dark:text-red-300'>
              退单说明（客人将收到 100% 全额退款）
            </Label>
            <Textarea
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              rows={2}
              className='text-xs'
            />
            <div className='flex justify-end gap-2'>
              <Button
                type='button'
                variant='outline'
                size='sm'
                onClick={() => setShowRefundBox(false)}
              >
                取消
              </Button>
              <Button
                type='button'
                variant='destructive'
                size='sm'
                disabled={refunding}
                onClick={handleRefund}
              >
                {refunding ? '退单中...' : '确认退单退款'}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </Dialog>
  )
}
