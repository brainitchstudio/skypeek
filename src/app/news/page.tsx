import { ArrowRight } from 'lucide-react';
import { description, ReleaseDate, title, WinterCover } from './skypeek-1-8/feature';

export const metadata = { title: 'SkyPeek News', description: 'Product news and release notes from SkyPeek.' };

export default function NewsPage() {
  return <>
    <h1>Latest news</h1>
    <a href="/news/skypeek-1-8" className="news-feature">
      <WinterCover />
      <div>
        <ReleaseDate />
        <h2>{title}</h2>
        <p>{description}</p>
        <span>Read the release notes <ArrowRight size={18} aria-hidden /></span>
      </div>
    </a>
  </>;
}
