import { NextResponse, type NextRequest } from "next/server";
import { isLanguage, LANGUAGES, type Language } from "@/i18n/languages";

export const config = { matcher: ["/((?!_next/static/|icon\\.svg$).*)"] };

export function proxy({ nextUrl, headers }: NextRequest) {
  const [, segment = "", ...rest] = nextUrl.pathname.split("/");
  if (isLanguage(segment)) return NextResponse.next();

  const respelled = LANGUAGES.find((language) => language.toLowerCase() === segment.toLowerCase());
  if (respelled) return NextResponse.redirect(new URL(["", respelled, ...rest].join("/"), nextUrl));

  const language = preferredLanguage(headers.get("accept-language"));
  return segment === ""
    ? NextResponse.redirect(new URL(`/${language}`, nextUrl))
    : NextResponse.rewrite(new URL(`/${language}${nextUrl.pathname}`, nextUrl));
}

function preferredLanguage(acceptLanguage: string | null): Language {
  return acceptLanguage?.toLowerCase().startsWith("pt") ? "pt-BR" : "en";
}
