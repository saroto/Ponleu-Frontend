import type { Metadata } from 'next'
import { Providers } from '@/components/Providers'
import { ThemeProvider } from '@/components/theme-provider'
import './globals.css'

// No title here: pages render <DocumentTitle> in the language chosen in the browser.
export const metadata: Metadata = {
  description: 'Ponleu referral engine',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    // next-themes sets the theme class and the language switcher sets lang before React hydrates/updates,
    // so the server's attributes can differ from the client's.
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
          <Providers>{children}</Providers>
        </ThemeProvider>
      </body>
    </html>
  )
}
