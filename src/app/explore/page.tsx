import { Explore } from '@/components/Explore';

export const metadata = {
  title: 'Explore SkyPeek',
  description: 'Read SkyPeek News, try the forecast tools and learn where your weather comes from.',
};

export default function ExplorePage() {
  return <main className="explore-public"><Explore /></main>;
}
