/** Tiny reply used by the app to measure the connection. */
export function GET() {
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
}
