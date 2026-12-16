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
      {/* Extensions can add body attributes such as vc-init before hydration. */}
      <body suppressHydrationWarning={process.env.NODE_ENV === "development"}>
        {children}
      </body>
    </html>
  );
}
