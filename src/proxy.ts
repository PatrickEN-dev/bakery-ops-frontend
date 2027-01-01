import { NextResponse, type NextRequest } from "next/server";
import { CHOSEN_LANGUAGE_COOKIE, ONE_YEAR_IN_SECONDS } from "@/i18n/chosen-language";
import { isLanguage, LANGUAGES, type Language } from "@/i18n/languages";

export const config = { matcher: ["/((?!_next/static/|icon\\.svg$).*)"] };

export function proxy({ nextUrl, headers, cookies }: NextRequest) {
  const [, segment = "", ...rest] = nextUrl.pathname.split("/");
  if (isLanguage(segment)) return followedFromTheSwitch(headers) ? rememberedPage(segment) : NextResponse.next();

  const respelled = LANGUAGES.find((language) => language.toLowerCase() === segment.toLowerCase());
  if (respelled) return NextResponse.redirect(new URL(["", respelled, ...rest].join("/"), nextUrl));

  const chosen = cookies.get(CHOSEN_LANGUAGE_COOKIE)?.value ?? "";
  const language = isLanguage(chosen) ? chosen : preferredLanguage(headers.get("accept-language") ?? "");
  if (segment === "") return NextResponse.redirect(new URL(`/${language}`, nextUrl));
  return isReadable(nextUrl.pathname)
    ? NextResponse.rewrite(new URL(`/${language}${nextUrl.pathname}`, nextUrl))
    : NextResponse.redirect(new URL(`/${language}/not-found`, nextUrl));
}

function isReadable(path: string): boolean {
  try {
    decodeURIComponent(path);
    return true;
  } catch {
    return false;
  }
}

// Before React is ready, the browser follows the language link by itself and only the server sees the choice.
// The referrer tells it apart: the pages send none, except through that link.
function followedFromTheSwitch(headers: Headers): boolean {
  const referrer = headers.get("referer") ?? "";
  return URL.canParse(referrer) && new URL(referrer).host === headers.get("host");
}

function rememberedPage(language: Language): NextResponse {
  const page = NextResponse.next();
  page.cookies.set(CHOSEN_LANGUAGE_COOKIE, language, { path: "/", maxAge: ONE_YEAR_IN_SECONDS, sameSite: "lax" });
  return page;
}

function preferredLanguage(acceptLanguage: string): Language {
  const [first = ""] = acceptLanguage
    .toLowerCase()
    .split(",")
    .map((range) => range.trim())
    .filter((range) => /^(pt|en)/.test(range) && qualityOf(range) > 0)
    .toSorted((one, other) => qualityOf(other) - qualityOf(one));
  return first.startsWith("pt") ? "pt-BR" : "en";
}

function qualityOf(range: string): number {
  return Number(range.split("q=")[1] ?? 1);
}
