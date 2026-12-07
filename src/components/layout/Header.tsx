"use client"

import * as React from "react"
import { Menu, Bell, User } from "lucide-react"
import { useAppDispatch, useAppSelector } from "@/lib/hooks"
import { toggleSidebar } from "@/store/slices/uiSlice"
import { ThemeToggle, Button, Dropdown, DropdownItem, DropdownDivider, Avatar } from "../ui"

export function Header() {
  const dispatch = useAppDispatch()
  
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-x-4 border-b border-[var(--color-border)] bg-[var(--color-surface)]/80 backdrop-blur-md px-4 shadow-sm sm:gap-x-6 sm:px-6 lg:px-8">
      <Button 
        variant="ghost" 
        size="sm" 
        className="-m-2.5 p-2.5 text-gray-700 dark:text-gray-300"
        onClick={() => dispatch(toggleSidebar())}
      >
        <span className="sr-only">Open sidebar</span>
        <Menu className="h-6 w-6" aria-hidden="true" />
      </Button>

      {/* Separator */}
      <div className="h-6 w-px bg-[var(--color-border)]" aria-hidden="true" />

      <div className="flex flex-1 gap-x-4 self-stretch lg:gap-x-6">
        <form className="relative flex flex-1" action="#" method="GET">
          {/* Search bar placeholder */}
        </form>
        
        <div className="flex items-center gap-x-4 lg:gap-x-6">
          <ThemeToggle />
          
          <Button variant="ghost" size="sm" className="-m-2.5 p-2.5 text-gray-400 hover:text-gray-500">
            <span className="sr-only">View notifications</span>
            <Bell className="h-6 w-6" aria-hidden="true" />
          </Button>

          {/* Separator */}
          <div className="hidden lg:block lg:h-6 lg:w-px lg:bg-[var(--color-border)]" aria-hidden="true" />

          {/* Profile dropdown */}
          <Dropdown
            trigger={
              <button type="button" className="-m-1.5 flex items-center p-1.5 focus:outline-none">
                <span className="sr-only">Open user menu</span>
                <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-xs font-semibold">AD</div>
              </button>
            }
          >
            <div className="px-4 py-2">
              <p className="text-sm font-medium">Admin User</p>
              <p className="text-xs text-gray-500 truncate">admin@example.com</p>
            </div>
            <DropdownDivider />
            <DropdownItem>Your Profile</DropdownItem>
            <DropdownItem>Settings</DropdownItem>
            <DropdownDivider />
            <DropdownItem className="text-[var(--color-error)]">Sign out</DropdownItem>
          </Dropdown>
        </div>
      </div>
    </header>
  )
}
