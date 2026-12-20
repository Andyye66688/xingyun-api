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
import type { SVGProps } from 'react'

import { cn } from '@/lib/utils'

export function Logo({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      id='newapi-logo'
      viewBox='0 0 24 24'
      xmlns='http://www.w3.org/2000/svg'
      height='24'
      width='24'
      fill='none'
      stroke='currentColor'
      strokeWidth='1.85'
      strokeLinecap='round'
      strokeLinejoin='round'
      className={cn('size-6', className)}
      {...props}
    >
      <title>New API</title>
      <path d='M5.9 15.4C4.9 9.9 8.9 5.1 16.6 5.6C12.8 6.9 9.9 9.5 8.8 14.1C7.9 14.7 6.9 15.2 5.9 15.4Z' fill='currentColor' stroke='none' />
      <path d='M18.1 8.6C19.1 14.1 15.1 18.9 7.4 18.4C11.2 17.1 14.1 14.5 15.2 9.9C16.1 9.3 17.1 8.8 18.1 8.6Z' fill='currentColor' fillOpacity='0.78' stroke='none' />
      <path d='M12 7.9L14.9 12L12 16.1L9.1 12L12 7.9Z' />
      <path d='M12 9.6C12.22 11 13 11.78 14.4 12C13 12.22 12.22 13 12 14.4C11.78 13 11 12.22 9.6 12C11 11.78 11.78 11 12 9.6Z' fill='currentColor' stroke='none' />
    </svg>
  )
}
