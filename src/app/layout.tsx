import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';

// Fredoka: friendly rounded display face. Lexend: built for reading fluency,
// with clear numerals for maths. Both are variable fonts kept in ./fonts
// (Latin subset, SIL OFL), so no build or page load depends on Google (KI-066).
const fredoka = localFont({
  src: './fonts/fredoka-latin-variable.woff2',
  weight: '300 700',
  variable: '--font-fredoka',
  display: 'swap',
});

const lexend = localFont({
  src: './fonts/lexend-latin-variable.woff2',
  weight: '100 900',
  variable: '--font-lexend',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Olympico: Maths and Science practice',
  description: 'Mathematics (Primary 1 to 6) and Science (Primary 2 to 6) practice for primary school children.',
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
