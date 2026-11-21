import type { Metadata } from 'next';
import { Fredoka, Lexend } from 'next/font/google';
import './globals.css';

// Fredoka: friendly rounded display face. Lexend: built for reading fluency,
// with clear numerals for maths. next/font self-hosts both at build time.
const fredoka = Fredoka({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--font-fredoka',
  display: 'swap',
});

const lexend = Lexend({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-lexend',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'JISMO: Maths and Science practice',
  description: 'Practice for JISMO Mathematics (Primary 1 to 6) and Science (Primary 2 to 6).',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${fredoka.variable} ${lexend.variable}`}>
      <body>{children}</body>
    </html>
  );
}
