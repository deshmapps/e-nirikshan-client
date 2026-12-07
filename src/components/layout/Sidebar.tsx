"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { useAppSelector, useAppDispatch } from "@/lib/hooks"
import { setSidebarOpen } from "@/store/slices/uiSlice"
import { 
  LayoutDashboard, 
  Users, 
  Settings, 
  FileText,
  ChevronLeft,
  X
} from "lucide-react"
import { Button } from "../ui"

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Users', href: '/users', icon: Users },
  { name: 'Reports', href: '/reports', icon: FileText },
  { name: 'Settings', href: '/settings', icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()
  const dispatch = useAppDispatch()
  const { sidebarOpen } = useAppSelector((state) => state.ui)

  return (
    <>
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={() => dispatch(setSidebarOpen(false))}
        />
      )}

      {/* Sidebar component */}
      <div
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col bg-[var(--color-surface)] border-r border-[var(--color-border)] transition-all duration-300",
          sidebarOpen ? "w-64" : "w-20 -translate-x-full md:translate-x-0"
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-4 border-b border-[var(--color-border)]">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-md bg-[var(--color-primary)] flex items-center justify-center">
              <span className="text-white font-bold">e</span>
            </div>
            {sidebarOpen && <span className="font-bold text-lg tracking-tight">e-Nirikshan</span>}
          </div>
          
          {/* Mobile close button */}
          <Button 
            variant="ghost" 
            size="sm" 
            className="md:hidden p-1"
            onClick={() => dispatch(setSidebarOpen(false))}
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navigation.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`)
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  isActive 
                    ? "bg-[var(--color-primary-50)] text-[var(--color-primary)] dark:bg-[var(--color-primary-900)] dark:text-[var(--color-primary-200)]" 
                    : "text-gray-700 hover:bg-[var(--color-surface-hover)] dark:text-gray-300",
                  !sidebarOpen && "md:justify-center md:px-0"
                )}
                title={!sidebarOpen ? item.name : undefined}
              >
                <item.icon className="h-5 w-5 shrink-0" />
                {sidebarOpen && <span>{item.name}</span>}
              </Link>
            )
          })}
        </nav>

        <div className="p-4 border-t border-[var(--color-border)] flex items-center justify-between">
          {sidebarOpen && (
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                <span className="text-sm font-medium">AD</span>
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-medium">Admin User</span>
                <span className="text-xs text-gray-500">admin@example.com</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
