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
  CheckmarkCircle02Icon,
  DatabaseIcon,
  Layers01Icon,
  LockKeyIcon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { ErrorState } from '@/components/error-state'
import { LanguageSwitcher } from '@/components/language-switcher'
import { LoadingState } from '@/components/loading-state'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Form } from '@/components/ui/form'
import { Skeleton } from '@/components/ui/skeleton'
import { useSystemConfig } from '@/hooks/use-system-config'
import { handleServerError } from '@/lib/handle-server-error'
import { accountPasswordSchema } from '@/lib/password-policy'
import { requireServerSuccess } from '@/lib/server-error-message'
import { cn } from '@/lib/utils'

import { buildSetupPayload, getSetupStatus, submitSetup } from './api'
import { AdminStep } from './components/admin-step'
import { CompleteStep } from './components/complete-step'
import { DatabaseStep } from './components/database-step'
import { StepNavigation } from './components/step-navigation'
import { UsageModeStep } from './components/usage-mode-step'
import type { SetupFormValues, SetupStatus } from './types'

const STEPS: {
  titleKey: string
  descriptionKey: string
  icon: IconSvgElement
}[] = [
  {
    titleKey: 'Database check',
    descriptionKey: 'Verify your database connection',
    icon: DatabaseIcon,
  },
  {
    titleKey: 'Administrator account',
    descriptionKey: 'Create credentials for the root user',
    icon: LockKeyIcon,
  },
  {
    titleKey: 'Usage mode',
    descriptionKey: 'Choose how the platform will operate',
    icon: Layers01Icon,
  },
  {
    titleKey: 'Review & initialize',
    descriptionKey: 'Confirm settings and finish setup',
    icon: CheckmarkCircle02Icon,
  },
]

const DEFAULT_FORM_VALUES: SetupFormValues = {
  username: '',
  password: '',
  confirmPassword: '',
  usageMode: 'external',
}

export function SetupWizard() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { systemName, logo, loading: systemConfigLoading } = useSystemConfig()

  const [currentStep, setCurrentStep] = useState(0)
  const [setupStatus, setSetupStatus] = useState<SetupStatus | undefined>()

  const form = useForm<SetupFormValues>({
    defaultValues: DEFAULT_FORM_VALUES,
    mode: 'onBlur',
  })

  const watchedValues = form.watch()

  const {
    data: statusResponse,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['setup-status'],
    queryFn: async () => requireServerSuccess(await getSetupStatus()),
    retry: false,
  })

  const mutation = useMutation({
    mutationKey: ['setup-submit'],
    mutationFn: submitSetup,
    onSuccess: async (response) => {
      if (response.success) {
        toast.success(t('System initialized successfully! Redirecting…'))
        await queryClient.invalidateQueries({ queryKey: ['setup-status'] })
        setTimeout(() => {
          navigate({ to: '/' })
        }, 1200)
      } else {
        handleServerError(
          response,
          t('Initialization failed, please try again.')
        )
      }
    },
    onError: (error) => {
      handleServerError(error, t('Failed to initialize system'))
    },
  })

  useEffect(() => {
    if (!statusResponse) return

    if (!statusResponse.success) {
      handleServerError(statusResponse, t('Failed to load setup status'))
      return
    }

    const status = statusResponse.data
    if (!status) return

    if (status.status) {
      navigate({ to: '/' })
      return
    }

    setSetupStatus(status)
    setCurrentStep(0)

    // Pre-fill usage mode if backend echoes it
    if (status.SelfUseModeEnabled) {
      form.setValue('usageMode', 'self', {
        shouldDirty: false,
        shouldTouch: false,
        shouldValidate: false,
      })
    } else if (status.DemoSiteEnabled) {
      form.setValue('usageMode', 'demo', {
        shouldDirty: false,
        shouldTouch: false,
        shouldValidate: false,
      })
    } else {
      form.setValue('usageMode', 'external', {
        shouldDirty: false,
        shouldTouch: false,
        shouldValidate: false,
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusResponse, navigate, form])

  useEffect(() => {
    if (!setupStatus) return

    // Reset admin fields when backend reports they are already initialized
    if (setupStatus.root_init) {
      form.setValue('username', '', {
        shouldDirty: false,
        shouldTouch: false,
        shouldValidate: false,
      })
      form.setValue('password', '', {
        shouldDirty: false,
        shouldTouch: false,
        shouldValidate: false,
      })
      form.setValue('confirmPassword', '', {
        shouldDirty: false,
        shouldTouch: false,
        shouldValidate: false,
      })
    }
  }, [setupStatus, form])

  const currentStepComponent = useMemo(() => {
    if (currentStep === 0) {
      return <DatabaseStep status={setupStatus} />
    }
    if (currentStep === 1) {
      return (
        <AdminStep
          form={form}
          rootInitialized={Boolean(setupStatus?.root_init)}
        />
      )
    }
    if (currentStep === 2) {
      return <UsageModeStep form={form} />
    }
    return <CompleteStep status={setupStatus} values={watchedValues} />
  }, [currentStep, setupStatus, form, watchedValues])

  const validateAdminStep = () => {
    if (setupStatus?.root_init) return true

    const username = form.getValues('username')?.trim()
    const password = form.getValues('password')
    const confirmPassword = form.getValues('confirmPassword')

    if (!username) {
      form.setError('username', {
        type: 'manual',
        message: t('Please enter an administrator username'),
      })
      toast.error(t('Please enter an administrator username'))
      return false
    }

    if (!accountPasswordSchema.safeParse(password).success) {
      form.setError('password', {
        type: 'manual',
        message: t('Password must contain between 8 and 128 characters.'),
      })
      toast.error(t('Password must contain between 8 and 128 characters.'))
      return false
    }

    if (password !== confirmPassword) {
      form.setError('confirmPassword', {
        type: 'manual',
        message: t('Passwords do not match'),
      })
      toast.error(t('Passwords do not match'))
      return false
    }

    return true
  }

  const validateUsageModeStep = () => {
    const usageMode = form.getValues('usageMode')
    if (!usageMode) {
      form.setError('usageMode', {
        type: 'manual',
        message: t('Select a usage mode to continue'),
      })
      toast.error(t('Select a usage mode to continue'))
      return false
    }
    return true
  }

  const handleNextStep = () => {
    if (currentStep === 1 && !validateAdminStep()) return
    if (currentStep === 2 && !validateUsageModeStep()) return

    setCurrentStep((step) => Math.min(step + 1, STEPS.length - 1))
  }

  const handlePreviousStep = () => {
    setCurrentStep((step) => Math.max(step - 1, 0))
  }

  const handleSubmit = async () => {
    const adminValid = validateAdminStep()
    const usageValid = validateUsageModeStep()
    if (!adminValid || !usageValid) return

    const payload = buildSetupPayload(
      form.getValues(),
      Boolean(setupStatus?.root_init)
    )

    mutation.mutate(payload)
  }

  const activeStepMeta = STEPS[currentStep] ?? STEPS[0]

  return (
    <div className='bg-background relative min-h-svh overflow-hidden py-8 sm:py-12'>
      {/* Ambient radial gradient backdrop */}
      <div
        aria-hidden
        className='pointer-events-none absolute inset-0 -z-10 opacity-35 dark:opacity-20'
        style={{
          background: [
            'radial-gradient(ellipse 55% 45% at 15% 15%, oklch(0.62 0.16 174 / 45%) 0%, transparent 70%)',
            'radial-gradient(ellipse 50% 40% at 85% 85%, oklch(0.66 0.15 220 / 40%) 0%, transparent 70%)',
          ].join(', '),
        }}
      />
      <div
        aria-hidden
        className='absolute inset-0 -z-10 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_40%,black_25%,transparent_100%)] bg-[size:3.5rem_3.5rem] opacity-[0.08]'
      />

      <div className='container mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 sm:px-6 lg:grid-cols-12 lg:items-start'>
        {/* Left Brand & Vertical Step Timeline Panel */}
        <aside className='border-border/60 bg-card/80 flex flex-col justify-between gap-6 rounded-3xl border p-6 shadow-sm backdrop-blur-xl sm:p-7 lg:col-span-4'>
          <div className='flex items-start justify-between gap-3'>
            <div className='flex items-center gap-3.5'>
              <div className='ring-border/60 bg-background relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl ring-1 shadow-sm'>
                {systemConfigLoading ? (
                  <Skeleton className='size-full rounded-2xl' />
                ) : (
                  <img
                    src={logo}
                    alt={t('System logo')}
                    className='size-full object-cover'
                  />
                )}
              </div>
              <div className='min-w-0'>
                {systemConfigLoading ? (
                  <Skeleton className='h-6 w-32' />
                ) : (
                  <h1 className='truncate text-xl font-bold tracking-tight'>
                    {t('Initialize')} {systemName}
                  </h1>
                )}
                <p className='text-muted-foreground mt-0.5 text-xs'>
                  {t('System setup wizard')}
                </p>
              </div>
            </div>
            <div className='shrink-0'>
              <LanguageSwitcher />
            </div>
          </div>

          <p className='text-muted-foreground text-xs leading-relaxed sm:text-sm'>
            {t(
              'Follow the guided steps to prepare your workspace before the first login.'
            )}
          </p>

          <ol className='grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1'>
            {STEPS.map((step, index) => {
              const isActive = currentStep === index
              const isCompleted = currentStep > index
              return (
                <li
                  key={step.titleKey}
                  className={cn(
                    'flex items-center gap-3 rounded-2xl border p-3 transition-all duration-200',
                    {
                      'border-primary/60 bg-primary/8 ring-primary/15 shadow-xs ring-2':
                        isActive,
                      'border-primary/30 bg-primary/5':
                        !isActive && isCompleted,
                      'border-border/50 bg-background/60':
                        !isActive && !isCompleted,
                    }
                  )}
                >
                  <div
                    className={cn(
                      'flex size-9 shrink-0 items-center justify-center rounded-xl border transition-colors',
                      isActive || isCompleted
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-muted/40 text-muted-foreground'
                    )}
                  >
                    <HugeiconsIcon
                      icon={step.icon}
                      strokeWidth={1.8}
                      className='size-4.5'
                    />
                  </div>
                  <div className='min-w-0 flex-1'>
                    <div className='flex items-center justify-between gap-2'>
                      <p className='truncate text-sm font-semibold'>
                        {t(step.titleKey)}
                      </p>
                      <span className='text-muted-foreground/60 shrink-0 font-mono text-[11px] font-semibold'>
                        0{index + 1}
                      </span>
                    </div>
                    <p className='text-muted-foreground mt-0.5 text-xs leading-snug'>
                      {t(step.descriptionKey)}
                    </p>
                  </div>
                </li>
              )
            })}
          </ol>
        </aside>

        {/* Right Setup Workspace Card */}
        <Card className='border-border/60 bg-card/90 rounded-3xl border shadow-xl backdrop-blur-xl lg:col-span-8'>
          <CardHeader className='border-border/40 flex flex-row items-center justify-between gap-4 border-b pb-5'>
            <div className='flex items-center gap-3'>
              <div className='bg-primary/12 text-primary flex size-10 shrink-0 items-center justify-center rounded-xl'>
                <HugeiconsIcon
                  icon={activeStepMeta.icon}
                  strokeWidth={1.8}
                  className='size-5'
                />
              </div>
              <div>
                <CardTitle className='text-lg font-semibold sm:text-xl'>
                  {t(activeStepMeta.titleKey)}
                </CardTitle>
                <CardDescription className='mt-0.5'>
                  {t(activeStepMeta.descriptionKey)}
                </CardDescription>
              </div>
            </div>
            <span className='border-border/60 bg-muted/40 text-muted-foreground shrink-0 rounded-full border px-3 py-1 font-mono text-xs font-medium'>
              {currentStep + 1} / {STEPS.length}
            </span>
          </CardHeader>

          <CardContent className='pt-6'>
            {isLoading && <LoadingState message={t('Loading setup status…')} />}
            {!isLoading && isError && (
              <ErrorState
                title={t('We could not load the setup status.')}
                onRetry={() => refetch()}
              />
            )}
            {!isLoading && !isError && (
              <Form {...form}>
                <form
                  className='space-y-6'
                  onSubmit={(event) => event.preventDefault()}
                >
                  {currentStepComponent}
                </form>
              </Form>
            )}
          </CardContent>

          {!isLoading && !isError && (
            <CardFooter className='border-border/40 w-full justify-end border-t pt-5'>
              <StepNavigation
                currentStep={currentStep}
                totalSteps={STEPS.length}
                onBack={handlePreviousStep}
                onNext={handleNextStep}
                onSubmit={handleSubmit}
                isSubmitting={mutation.isPending}
              />
            </CardFooter>
          )}
        </Card>
      </div>
    </div>
  )
}
