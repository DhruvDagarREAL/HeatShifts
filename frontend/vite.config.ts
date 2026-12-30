// Only the standalone development server needs to forward browser requests.
// Vercel dev and production route the original /api paths at the project root.
export default ({ mode }: { mode: string }) =>
  mode === "standalone"
    ? { server: { proxy: { "/api": "http://127.0.0.1:8000" } } }
    : {};
