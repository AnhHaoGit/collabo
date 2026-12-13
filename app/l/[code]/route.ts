import { after } from "next/server";
import { countVisit, findLink, isPerson } from "@/lib/db/campaign-links";

type Context = { params: Promise<{ code: string }> };

/** Opens a tracking link: counts the visit and sends the person on to the product. */
export async function GET(request: Request, context: Context) {
  const link = await findLink((await context.params).code);
  if (!link)
    return new Response("This link is no longer available.", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "X-Robots-Tag": "noindex",
      },
    });
  if (request.method === "GET" && isPerson(request.headers)) {
    const headers = new Headers(request.headers);
    after(() =>
      countVisit(link, headers).catch((error) =>
        console.error(
          "[links]",
          error instanceof Error ? error.message : error,
        ),
      ),
    );
  }
  return new Response(null, {
    status: 302,
    headers: {
      Location: link.target,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
