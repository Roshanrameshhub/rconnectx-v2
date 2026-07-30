import type { Metadata, Viewport } from 'next'
import { GeistSans } from 'geist/font/sans'
import { GeistMono } from 'geist/font/mono'
import { Analytics } from '@vercel/analytics/next'
import { AppProviders } from '@/components/providers/app-providers'
import './globals.css'

export const metadata: Metadata = {
  title: 'RConnectX | The Future of Startup Networking',
  description: 'Join the next-generation startup ecosystem. Connect with founders, developers, mentors, and build the future together.',
  keywords: ['startup', 'networking', 'founders', 'developers', 'AI', 'collaboration', 'ecosystem', 'RConnectX'],
  authors: [{ name: 'RConnectX' }],
  icons: {
    icon: [
      { url: '/rconnectx-icon.png', type: 'image/png' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/rconnectx-icon.png',
  },
  openGraph: {
    title: 'RConnectX | The Future of Startup Networking',
    description: 'Join the next-generation startup ecosystem.',
    type: 'website',
  },
}

export const viewport: Viewport = {
  themeColor: '#F8FAFC',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  colorScheme: 'light',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} bg-background`}
      suppressHydrationWarning
    >
      <body className={`${GeistSans.className} font-sans antialiased min-h-screen bg-background text-foreground`}>
        <AppProviders>{children}</AppProviders>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
