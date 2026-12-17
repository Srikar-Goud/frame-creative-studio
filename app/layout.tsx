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
      </head>
      <body>{children}</body>
    </html>
  );
}
