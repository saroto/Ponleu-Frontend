'use client'

import { ChevronDown, LogOut } from 'lucide-react'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useI18n } from '@/i18n'
import { useAuth } from '@/hook/auth'

/** "Chea Sovann" -> "CS". */
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('')

/** Signed-in user in the navbar: avatar, name and role; the menu holds account details and Log out. */
export function UserMenu() {
  const { shell, logout } = useAuth()
  const { t, label } = useI18n()
  if (!shell) return null
  const { fullName, username, role } = shell.user

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex items-center gap-2 rounded-md px-1.5 py-1 outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
        aria-label={fullName}
      >
        <Avatar size="sm">
          <AvatarFallback className="text-[0.65rem] font-medium">{initials(fullName)}</AvatarFallback>
        </Avatar>
        <span className="hidden max-w-40 flex-col items-start text-left leading-tight sm:flex">
          <span className="truncate text-sm font-medium">{fullName}</span>
          <span className="text-xs text-muted-foreground">{label(t.role, role)}</span>
        </span>
        <ChevronDown className="size-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex flex-col gap-0.5">
            <span className="text-sm font-medium text-foreground">{fullName}</span>
            <span className="font-mono text-xs">{username}</span>
            <span className="text-xs">{label(t.role, role)}</span>
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={logout}>
          <LogOut /> {t.nav.logOut}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
