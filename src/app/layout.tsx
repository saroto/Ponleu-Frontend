import type { Metadata } from 'next'
import { Providers } from '@/components/Providers'
import './globals.css'
import { ThemeProvider } from "@/components/theme-provider"

export const metadata: Metadata = {
  title: { template: '%s · Ponleu', default: 'Ponleu' },
  description: 'Ponleu referral engine',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body>
         <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >       
          <Providers>{children}</Providers>
        </ThemeProvider>
      </body>
    </html>
  )
}
