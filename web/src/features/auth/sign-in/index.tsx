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
import { Link, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useStatus } from '@/hooks/use-status'

import { AuthLayout } from '../auth-layout'
import { TermsFooter } from '../components/terms-footer'
import { UserAuthForm } from './components/user-auth-form'

export function SignIn() {
  const { t } = useTranslation()
  const { redirect } = useSearch({ from: '/(auth)/sign-in' })
  const { status } = useStatus()
  const allowRegister =
    !status?.self_use_mode_enabled && status?.register_enabled !== false

  return (
    <AuthLayout mode='sign-in'>
      <div className='w-full space-y-5'>
        <div className='space-y-1'>
          <h2 className='text-foreground text-xl font-bold tracking-tight'>
            {t('Welcome back')}
          </h2>
          <p className='text-muted-foreground text-[13px]'>
            {t('Sign in to continue to your workspace')}
          </p>
        </div>

        {allowRegister && (
          <div className='bg-muted/70 border-border grid grid-cols-2 rounded-[10px] border p-1'>
            <span className='bg-background text-foreground flex h-8.5 items-center justify-center rounded-[7px] text-sm font-semibold shadow-xs'>
              {t('Sign in')}
            </span>
            <Link
              to='/sign-up'
              className='text-muted-foreground hover:text-foreground flex h-8.5 items-center justify-center rounded-[7px] text-sm font-medium transition-colors'
            >
              {t('Sign up')}
            </Link>
          </div>
        )}

        <UserAuthForm redirectTo={redirect} />

        <TermsFooter
          variant='sign-in'
          status={status}
          className='text-muted-foreground text-center'
        />
      </div>
    </AuthLayout>
  )
}
