import './globals.css';
import { Geist } from 'next/font/google';
import { cn } from '@/lib/utils';
import { ThemeProvider } from '@/components/theme-provider';

const geist = Geist({ subsets: ['latin'], variable: '--font-sans' });

export const metadata = {
  title: 'NeuralTube',
  description: 'AI research talks, podcasts and lectures from the top AI researchers',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning className={cn('font-sans no-scrollbar', geist.variable)}>
      <body>
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
