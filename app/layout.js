import "./globals.css";

export const metadata = {
  title: "New Tab",
  description: "Custom new tab dashboard",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
