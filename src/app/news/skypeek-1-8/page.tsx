import { ArrowLeft, ArrowRight } from 'lucide-react';
import { description, ReleaseDate, title, WinterCover } from './feature';

export const metadata = { title: title + ' | SkyPeek News', description };

export default function ReleasePost() {
  return <article>
    <a className="news-back" href="/news"><ArrowLeft size={17} aria-hidden /> All news</a>
    <ReleaseDate />
    <h1>{title}</h1>
    <p>Will it snow on the drive home? In SkyPeek 1.8, you can check the whole afternoon without opening each hour. The forecast now keeps snow, rain and wintry mix in view alongside temperature, wind and precipitation chances.</p>
    <WinterCover />
    <h2>What does the percentage mean?</h2>
    <p>In Fairbanks on December 14, the 8 AM forecast showed <strong>Light Snow</strong> and <strong>Precip. 84%</strong>. The National Weather Service expected light snow and gave an 84% chance of precipitation of any kind.</p>
    <p>When a connected WeatherAPI forecast provides a separate snow chance, you’ll see it labeled <strong>Snow</strong> alongside the rain chance. You can still tap an hour to see where the numbers came from.</p>
    <h2>Pick a day, then a time</h2>
    <p>Open <strong>Look Ahead</strong> to compare Saturday and Sunday. Weekend Planner weighs temperature, wind and precipitation to suggest a three-hour stretch outdoors. If another suitable window is available, you’ll see a backup too.</p>
    <p>Planning further out? Switch to <strong>10 Day</strong> to scan conditions, highs, lows and precipitation chances. SkyPeek remembers your tab and selected date when you come back during the same visit.</p>
    <h2>From a warning to the map and back</h2>
    <p>Open an alert, choose <strong>View on radar</strong>, then use your browser’s Back button to return to that warning. If the alert has dropped off the latest list, SkyPeek tells you what changed.</p>
    <h2>Finding your way on a phone</h2>
    <p>On taller phones, Today, Hourly, Radar and Alerts are one tap away along the bottom. Open <strong>More</strong> for Look Ahead, saved places and Settings. Choose <strong>Explore SkyPeek</strong> to read the news and see how the forecast works. Short screens keep the compact menu to leave room for the map.</p>
    <p>We also added a backup for setup progress to help Safari remember when you’ve finished or skipped the welcome tour. Clearing all site data still resets setup.</p>
    <footer><a href="/news">All news</a><a className="news-app" href="/app">See your forecast <ArrowRight size={17} aria-hidden /></a></footer>
  </article>;
}
