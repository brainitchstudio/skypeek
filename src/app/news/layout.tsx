import { ArrowUpRight } from 'lucide-react';
import type { ReactNode } from 'react';
import './news.css';

export default function NewsLayout({ children }: { children: ReactNode }) {
  return <div className="sky-news">
    <header>
      <a className="news-logo" href="/news">SkyPeek <span>News</span></a>
      <a className="news-app" href="/explore">Explore SkyPeek <ArrowUpRight size={17} aria-hidden /></a>
    </header>
    <main>{children}</main>
  </div>;
}
