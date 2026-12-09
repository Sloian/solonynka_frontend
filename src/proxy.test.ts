import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import proxy from "./proxy";

function visit(path: string, headers: Record<string, string> = {}) {
  return proxy(new NextRequest(`http://localhost${path}`, { headers }));
}

describe("proxy", () => {
  it.each([
    [{}, "/en"],
    [{ "accept-language": "en-US,en;q=0.9" }, "/en"],
    [{ "accept-language": "uk-UA,uk;q=0.9,en;q=0.8" }, "/uk"],
    [{ "accept-language": "de-DE,de;q=0.9,en;q=0.5,uk;q=0.7" }, "/uk"],
    [{ "accept-language": "de-DE,de;q=0.9" }, "/en"],
    [{ "accept-language": "fr, uk;q=0" }, "/en"],
    [{ "accept-language": "ru-RU,ru;q=0.9,en;q=0.8" }, "/ru"],
    [{ "accept-language": "uk", cookie: "NEXT_LOCALE=en" }, "/en"],
    [{ "accept-language": "en", cookie: "NEXT_LOCALE=ru" }, "/ru"],
  ])("redirects / with %j to %s", (headers, path) => {
    const location = visit("/", headers).headers.get("location");
    expect(location && new URL(location).pathname).toBe(path);
  });

  it("remembers a language that differs from the browser's", () => {
    const response = visit("/en", { "accept-language": "uk" });
    expect(response.headers.get("location")).toBeNull();
    expect(response.cookies.get("NEXT_LOCALE")?.value).toBe("en");
  });
});
