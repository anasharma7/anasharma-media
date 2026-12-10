import Link from 'next/link';
import Ticker from '@/components/Ticker';
import Masthead from '@/components/Masthead';
import Footer from '@/components/Footer';
import EchoGrid from '@/components/games/EchoGrid';

export const metadata = {
  title: 'Echo Grid — doomscroll.txt',
  description: 'Watch the pattern, echo it back. Every round adds a step.',
};

export default function EchoGridPage() {
  return (
    <>
      <Ticker />
      <Masthead />
      <main className="river">
        <div className="section-eyebrow" style={{ marginTop: '48px' }}>
          Games
        </div>
        <h1 className="feature-headline" style={{ fontSize: 'clamp(26px, 4vw, 40px)' }}>
          Echo Grid
        </h1>
        <p className="feature-dek" style={{ marginBottom: '32px' }}>
          Watch the pattern, echo it back. Every round adds a step.
        </p>
        <EchoGrid />
        <Link href="/games" className="back-link">
          ← more games
        </Link>
      </main>
      <Footer />
    </>
  );
}
