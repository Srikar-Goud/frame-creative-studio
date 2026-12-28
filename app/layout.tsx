import "./style.css";
export const metadata = {
  title: "FRAME — Creative Intelligence Studio",
  description:
    "Build a YouTube release kit for your next film or music project.",
  twitter: { card: "summary_large_image", images: ["/opengraph-image"] },
  openGraph: {
    title: "FRAME — Creative Intelligence Studio",
    description: "From creative concept to release kit.",
    type: "website",
    images: ["/opengraph-image"],
  },
  metadataBase: new URL(
    process.env.FRAME_SITE_URL ??
      (process.env.VERCEL_PROJECT_PRODUCTION_URL
        ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL
        : "http://localhost:3000"),
  ),
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(()=>{let light=matchMedia('(prefers-color-scheme:light)').matches;try{if(localStorage.theme)light=localStorage.theme==='light'}catch{}document.documentElement.classList.toggle('light',light)})()`,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(() => {
  if (location.pathname !== '/' || (location.hash && location.hash !== '#Overview')) return;
  if (performance.getEntriesByType('navigation')[0]?.type !== 'reload') return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const root = document.documentElement;
  root.setAttribute('data-hero-intro', '');
  function dismiss() {
    root.removeAttribute('data-hero-intro');
    window.removeEventListener('keydown', dismiss);
    window.removeEventListener('hashchange', dismiss);
    window.removeEventListener('pointerdown', dismiss);
  }
  window.addEventListener('keydown', dismiss);
  window.addEventListener('hashchange', dismiss);
  window.addEventListener('pointerdown', dismiss);
  setTimeout(dismiss, 2000);
})()`,
          }}
        />
      </head>
      <body>
        <div className="hero-intro" aria-hidden="true">
          <div className="intro-eye">
            <svg
              viewBox="-100 -100 200 200"
              fill="#09090b"
              stroke="#d3f88b"
              strokeWidth=".45"
            >
              {Array.from({ length: 10 }, (_, n) => (
                <g key={n} transform={`rotate(${36 * n})`}>
                  <path d="M0 0 Q-22 -58 0 -100 A100 100 0 0 1 58.78 -80.9 Q16.3 -59.8 0 0" />
                </g>
              ))}
            </svg>
          </div>
          <div className="intro-lockup">
            <svg
              viewBox="0 0 36 36"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              width="54"
              height="54"
            >
              <path d="M2 13V3h11m10 0h11v10m0 10v10H23M2 23v10h11" />
              <path d="M12 26V11h13M12 18h10" />
            </svg>
            <span>FRAME</span>
          </div>
        </div>
        {children}
      </body>
    </html>
  );
}
