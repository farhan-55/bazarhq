import "./globals.css";

export const metadata = {
  title: "BazarHQ — Launch Your Online Store in Minutes",
  description:
    "Create a beautiful online storefront with bKash, Nagad, Rocket, and SSLCommerz built in. Designed for modern Bangladeshi merchants.",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className="h-full antialiased"
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..700;1,9..144,400..700&family=Geist+Mono:wght@400..700&family=Hind+Siliguri:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400..700&display=swap"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#F7EFE0] text-[#241F1C] selection:bg-[#A6472F]/15 selection:text-[#7C331F]">
        {children}
      </body>
    </html>
  );
}
