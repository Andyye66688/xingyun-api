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
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { useStatus } from '@/hooks/use-status'

import { AuthLayout } from '../auth-layout'
import { TermsFooter } from '../components/terms-footer'
import { SignUpForm } from './components/sign-up-form'

export function SignUp() {
  const { t } = useTranslation()
  const { status } = useStatus()

  return (
    <AuthLayout mode='sign-up'>
      <div className='w-full space-y-3.5'>
        <h2 className='sr-only'>{t('Create an account')}</h2>

        <div className='bg-muted/70 border-border grid grid-cols-2 rounded-[10px] border p-1'>
          <Link
            to='/sign-in'
            className='text-muted-foreground hover:text-foreground flex h-8.5 items-center justify-center rounded-[7px] text-sm font-medium transition-colors'
          >
            {t('Sign in')}
          </Link>
          <span className='bg-background text-foreground flex h-8.5 items-center justify-center rounded-[7px] text-sm font-semibold shadow-xs'>
            {t('Sign up')}
          </span>
        </div>

        <SignUpForm />

        <TermsFooter
          variant='sign-up'
          status={status}
          className='text-muted-foreground text-center'
        />
      </div>
    </AuthLayout>
  )
}
