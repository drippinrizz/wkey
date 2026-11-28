/**
 * Site page transition. A template (not a layout) re-mounts on every route change, so the CSS
 * `wk-page-enter` animation (a tasteful horizontal slide + fade, ~240ms, see globals.css) runs each
 * time a new page arrives. It wraps only the page body — the header and footer live in the layout and
 * stay put. SSR-safe (plain markup, animation is presentational), and it fully freezes under
 * prefers-reduced-motion. Scroll restoration and back/forward are untouched (Next owns those).
 */
export default function SiteTemplate({ children }: { children: React.ReactNode }) {
  return <div className="wk-page-enter">{children}</div>;
}
