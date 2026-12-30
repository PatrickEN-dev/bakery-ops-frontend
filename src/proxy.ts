import { NextResponse, type NextRequest } from "next/server";
import { isLanguage, LANGUAGES, type Language } from "@/i18n/languages";

export const config = { matcher: ["/((?!_next/static/|icon\\.svg$).*)"] };

export function proxy({ nextUrl, headers }: NextRequest) {
  const [, segment = "", ...rest] = nextUrl.pathname.split("/");
  if (isLanguage(segment)) return NextResponse.next();

  const respelled = LANGUAGES.find((language) => language.toLowerCase() === segment.toLowerCase());
  if (respelled) return NextResponse.redirect(new URL(["", respelled, ...rest].join("/"), nextUrl));

  const language = preferredLanguage(headers.get("accept-language"));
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

function preferredLanguage(acceptLanguage: string | null): Language {
  return acceptLanguage?.toLowerCase().startsWith("pt") ? "pt-BR" : "en";
}
