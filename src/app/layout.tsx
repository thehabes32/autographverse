import type { Metadata } from 'next'
import './globals.css'
import { Header } from '@/components/layout/Header'
import { Footer } from '@/components/layout/Footer'
import { Toaster } from 'react-hot-toast'

export const metadata: Metadata = {
  title: 'Autographverse — Daily Autograph Guessing Game',
  description: 'Can you identify the player from just their autograph? A daily collectibles guessing game.',
  openGraph: {
    title: 'Autographverse',
    description: 'Guess the player from their autograph. A daily collectibles guessing game.',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-bg-primary text-slate-100 flex flex-col antialiased">
        <Header />
        <main className="flex-1">
          {children}
        </main>
        <Footer />
        <Toaster
          position="top-center"
          toastOptions={{
            style: {
              background: '#13131f',
              color: '#e2e8f0',
              border: '1px solid #1e1e2e',
            },
            success: {
              iconTheme: { primary: '#22c55e', secondary: '#07070f' },
            },
            error: {
              iconTheme: { primary: '#ef4444', secondary: '#07070f' },
            },
          }}
        />
      </body>
    </html>
  )
}
