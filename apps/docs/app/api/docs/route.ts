export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  if (query.get("format") !== "markdown")
    return new Response(null, { status: 400 });
  const slug = (query.get("path") ?? "")
    .split("/")
    .filter(Boolean)
    .map(encodeURIComponent)
    .join("/");
  // Response.redirect defaults to 302; this endpoint answers 307.
  return Response.redirect(
    new URL(`/docs${slug ? `/${slug}` : ""}.md`, request.url),
    307,
  );
}
