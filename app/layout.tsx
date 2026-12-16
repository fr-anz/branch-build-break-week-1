import "@fontsource-variable/manrope";
import "@fontsource-variable/newsreader";
import "./style.css";

export const metadata = {
  title: "Branch | Seven years, one life",
  description:
    "Imagine a life in 3D. Make seven yearly decisions and explore the paths you left behind.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
