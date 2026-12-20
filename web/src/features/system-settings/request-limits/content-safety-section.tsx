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
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import * as z from 'zod'

import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'

import {
  SettingsForm,
  SettingsSwitchContent,
  SettingsSwitchItem,
} from '../components/settings-form-layout'
import { SettingsPageFormActions } from '../components/settings-page-context'
import { SettingsSection } from '../components/settings-section'
import { useUpdateOption } from '../hooks/use-update-option'

const contentSafetySchema = z.object({
  'content_safety.enabled': z.boolean(),
  'content_safety.use_builtin_rules': z.boolean(),
  'content_safety.blocked_keywords': z.string().optional(),
})

type ContentSafetyFormValues = z.infer<typeof contentSafetySchema>

type ContentSafetySectionProps = {
  defaultValues: {
    'content_safety.enabled': boolean
    'content_safety.use_builtin_rules': boolean
    'content_safety.blocked_keywords': string
  }
}

export function ContentSafetySection({
  defaultValues,
}: ContentSafetySectionProps) {
  const updateOption = useUpdateOption()
  const form = useForm<ContentSafetyFormValues>({
    resolver: zodResolver(contentSafetySchema),
    defaultValues,
  })

  useEffect(() => {
    form.reset(defaultValues)
  }, [defaultValues, form])

  const onSubmit = async (values: ContentSafetyFormValues) => {
    const entries = Object.entries(values) as Array<
      [keyof ContentSafetyFormValues, string | boolean | undefined]
    >
    for (const [key, value] of entries) {
      if (value !== defaultValues[key]) {
        await updateOption.mutateAsync({ key, value: value ?? '' })
      }
    }
  }

  return (
    <SettingsSection title='违规内容拦截'>
      <Form {...form}>
        <SettingsForm onSubmit={form.handleSubmit(onSubmit)}>
          <SettingsPageFormActions
            onSave={form.handleSubmit(onSubmit)}
            isSaving={updateOption.isPending}
          />

          <FormField
            control={form.control}
            name='content_safety.enabled'
            render={({ field }) => (
              <SettingsSwitchItem>
                <SettingsSwitchContent>
                  <FormLabel>启用请求内容合规拦截</FormLabel>
                  <FormDescription>
                    对全站对话、生图、生视频、Midjourney 与工作台提示词进行预检，命中违禁词会在请求上游前直接拦截（返回 HTTP 400）
                  </FormDescription>
                </SettingsSwitchContent>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
              </SettingsSwitchItem>
            )}
          />

          <FormField
            control={form.control}
            name='content_safety.use_builtin_rules'
            render={({ field }) => (
              <SettingsSwitchItem>
                <SettingsSwitchContent>
                  <FormLabel>启用内置高危合规词库</FormLabel>
                  <FormDescription>
                    默认拦截涉未成年人不良、露骨色情脱衣换脸、制爆制毒枪支、暴力恐袭自残与诈骗伪造等高危词汇
                  </FormDescription>
                </SettingsSwitchContent>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
              </SettingsSwitchItem>
            )}
          />

          <FormField
            control={form.control}
            name='content_safety.blocked_keywords'
            render={({ field }) => (
              <FormItem>
                <FormLabel>自定义违禁屏蔽词（每行或逗号分隔）</FormLabel>
                <FormControl>
                  <Textarea
                    rows={5}
                    placeholder='例如：违规词A, 违规词B（每行一个或使用逗号分隔，不区分大小写）'
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  除内置合规规则外，额外追加平台自定义封禁词汇，修改保存后立即生效
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </SettingsForm>
      </Form>
    </SettingsSection>
  )
}
