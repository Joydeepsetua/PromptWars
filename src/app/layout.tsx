import "./globals.css";
export const metadata = {
  title: "Yearly — Your year. Understood.",
  description: "A private space to reflect on your year.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
