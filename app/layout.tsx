import "@fontsource-variable/dm-sans/index.css";
import "@fontsource-variable/nunito/index.css";
import "./style.css";
export const metadata = {
  title: "Slidejoy · Sliding Puzzle",
  description: "Slide the tiles to piece your favorite pictures back together.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
