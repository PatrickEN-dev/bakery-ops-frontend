import { createCn } from "cn/config";

const TEXT_SIZES = [
  "tab",
  "note",
  "small",
  "body",
  "phone",
  "section",
  "figure",
  "result",
  "answer",
  "answer-wide",
  "title",
  "total",
];

export const cn = createCn({ extend: { theme: { text: TEXT_SIZES } } });
