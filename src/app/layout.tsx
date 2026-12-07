import { ThemeProvider } from "@/providers/ThemeProvider"
import { StoreProvider } from "@/providers/StoreProvider"
import { QueryProvider } from "@/providers/QueryProvider"
import { Toast } from "@/components/ui"
import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "./globals.css"

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "e-Nirikshan",
  description: "Advanced inspection and monitoring platform",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" translate="no" suppressHydrationWarning>
      <body className={inter.className}>
        <StoreProvider>
          <QueryProvider>
            <ThemeProvider
              attribute="class"
              defaultTheme="system"
              enableSystem
              disableTransitionOnChange
            >
              {children}
              <Toast />
            </ThemeProvider>
          </QueryProvider>
        </StoreProvider>
      </body>
    </html>
  )
}
