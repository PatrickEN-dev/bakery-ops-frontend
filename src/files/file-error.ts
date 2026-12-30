export type FileProblem =
  "too-large" | "too-long" | "too-slow" | "not-a-spreadsheet" | "other-format" | "password" | "damaged" | "empty";

export class FileError extends Error {
  readonly problem: FileProblem;

  constructor(problem: FileProblem) {
    super(problem);
    this.name = "FileError";
    this.problem = problem;
  }
}
