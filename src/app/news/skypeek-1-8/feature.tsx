export const title = 'SkyPeek 1.8 makes winter forecasts easier to read';
export const description = 'See snow in the hourly forecast, compare Saturday and Sunday, and follow an alert straight to Radar.';

export function ReleaseDate() {
  return <p className="news-date">Release notes <time dateTime="2026-12-14">December 14, 2026</time></p>;
}

export function WinterCover() {
  return <svg className="winter-cover" viewBox="0 0 720 440" aria-hidden="true">
    <defs>
      <linearGradient id="dawn" x2="0" y2="1">
        <stop stopColor="#84bce4" /><stop offset=".65" stopColor="#fce5cc" />
      </linearGradient>
      <path id="fir" d="M0 0 -13 31 -7 30 -20 54 -10 52 -26 81 -3 78 -3 89 3 89 3 78 26 81 10 52 20 54 7 30 13 31Z" />
    </defs>
    <rect width="720" height="440" fill="url(#dawn)" />
    <circle cx="503" cy="163" r="82" fill="#fff1b9" />
    <path fill="#819fb9" d="M0 240 162 131 275 208 383 121 545 243 720 164V440H0Z" />
    <path fill="#f2f8ff" d="M295 192 383 121 469 186 402 162 391 179 362 153ZM88 181 162 131 224 173 158 150Z" />
    <path fill="#537797" d="M0 164Q169 211 347 298Q545 222 720 190V440H0Z" />
    <path fill="#e1edf8" d="M0 229Q223 226 497 358L720 310V440H0Z" />
    <path fill="#fff" d="M0 389Q227 355 449 291T720 251V440H0Z" />
    {[[83,210,1],[121,160,1.7],[187,217,.87],[552,205,.64],[588,166,1.1],[643,117,1.65],[696,165,1]].map(([x,y,k]) =>
      <use key={x} href="#fir" transform={`translate(${x} ${y}) scale(${k})`} fill="#244961" />)}
    <path fill="#c3dced" d="M0 277Q169 303 357 369T720 394V440H0Z" />
    <path fill="#f8fcff" d="M0 409Q168 373 364 371T720 315V440H0Z" />
    {Array.from({length: 80}, (_, i) => <circle key={i} cx={(i * 137 + 12) % 720} cy={(i * i * 27 + i * 7 + 12) % 360} r={1 + i % 4} fill="white" opacity=".85" />)}
  </svg>;
}
