import Link from 'next/link';
import Ticker from '@/components/Ticker';
import Masthead from '@/components/Masthead';
import Footer from '@/components/Footer';
import GlitchReflex from '@/components/games/GlitchReflex';

export const metadata = {
  title: 'Glitch Reflex — doomscroll.txt',
  description: 'Wait for the flip, then hit it. Your reflexes, in milliseconds.',
};

export default function GlitchReflexPage() {
  return (
    <>
      <Ticker />
      <Masthead />
      <main className="river">
        <div className="section-eyebrow" style={{ marginTop: '48px' }}>
          Games
        </div>
        <h1 className="feature-headline" style={{ fontSize: 'clamp(26px, 4vw, 40px)' }}>
          Glitch Reflex
        </h1>
        <p className="feature-dek" style={{ marginBottom: '32px' }}>
          Wait for the flip, then hit it. Your reflexes, in milliseconds.
        </p>
        <GlitchReflex />
        <Link href="/games" className="back-link">
          ← more games
        </Link>
      </main>
      <Footer />
    </>
  );
}
