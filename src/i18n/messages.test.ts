import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadMessages, NAMESPACES } from "./messages";
import { routing } from "./routing";

type Tree = { [key: string]: string | Tree };

// { form: { errors: { min: "…" } } } → { "form.errors.min": "…" }
function flatten(tree: Tree, prefix = ""): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((acc, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === "string" ? { ...acc, [path]: value } : { ...acc, ...flatten(value, path) };
  }, {});
}

const placeholders = (message: string) => [...message.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();

describe.each(routing.locales)("messages: %s", (locale) => {
  it("has a file for every namespace and nothing else", () => {
    const dir = fileURLToPath(new URL(`./locales/${locale}`, import.meta.url));
    const files = readdirSync(dir).map((file) => file.replace(/\.json$/, ""));
    expect(files.sort()).toEqual([...NAMESPACES].sort());
  });

  it("has the same keys and placeholders as en", async () => {
    const reference = flatten(await loadMessages("en"));
    const messages = flatten(await loadMessages(locale));

    expect(Object.keys(messages).sort()).toEqual(Object.keys(reference).sort());
    for (const [key, message] of Object.entries(messages)) {
      expect(placeholders(message), key).toEqual(placeholders(reference[key]));
    }
  });
});
