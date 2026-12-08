import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page not-found">
      <h1>
        <span lang="uk">Сторінку не знайдено</span> · <span lang="en">Page not found</span>
      </h1>
      <p>
        <Link href="/uk" hrefLang="uk" lang="uk">
          Відкрити касу
        </Link>{" "}
        ·{" "}
        <Link href="/en" hrefLang="en" lang="en">
          Open the cashier
        </Link>
      </p>
    </main>
  );
}
