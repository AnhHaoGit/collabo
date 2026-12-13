/*
 * Tiny spreadsheet engine. Cells are addressed like A1 (column letter, row
 * number starting at 1). Formulas start with "=" and support + - * / ^,
 * parentheses, cell references, ranges inside functions and these
 * functions: SUM, AVERAGE, MIN, MAX, COUNT, ROUND, ABS, IF.
 */

export type CellValue = number | string | null;
export type Evaluated = { value: CellValue; error: string | null };

export function columnLetter(index: number): string {
  let n = index + 1;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function columnIndex(letters: string): number {
  let n = 0;
  for (const char of letters.toUpperCase()) n = n * 26 + (char.charCodeAt(0) - 64);
  return n - 1;
}

type Token =
  | { t: "num"; v: number }
  | { t: "str"; v: string }
  | { t: "ref"; c: number; r: number }
  | { t: "range"; c1: number; r1: number; c2: number; r2: number }
  | { t: "fn"; v: string }
  | { t: "op"; v: string }
  | { t: "(" }
  | { t: ")" }
  | { t: "," };

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < input.length) {
    const char = input[i];
    if (/\s/.test(char)) {
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(char)) {
      const match = /^[0-9]*\.?[0-9]+(e[+-]?[0-9]+)?/i.exec(input.slice(i));
      if (!match) throw new Error("Bad number");
      tokens.push({ t: "num", v: Number(match[0]) });
      i += match[0].length;
      continue;
    }
    if (char === '"') {
      const end = input.indexOf('"', i + 1);
      if (end < 0) throw new Error("Missing closing quote");
      tokens.push({ t: "str", v: input.slice(i + 1, end) });
      i = end + 1;
      continue;
    }
    const range = /^\$?([A-Z]{1,2})\$?([0-9]+):\$?([A-Z]{1,2})\$?([0-9]+)/i.exec(input.slice(i));
    if (range) {
      tokens.push({ t: "range", c1: columnIndex(range[1]), r1: Number(range[2]) - 1, c2: columnIndex(range[3]), r2: Number(range[4]) - 1 });
      i += range[0].length;
      continue;
    }
    const word = /^[A-Z_]+[0-9]*/i.exec(input.slice(i));
    if (word) {
      const text = word[0];
      const ref = /^\$?([A-Z]{1,2})\$?([0-9]+)$/i.exec(text);
      if (ref && input[i + text.length] !== "(") {
        tokens.push({ t: "ref", c: columnIndex(ref[1]), r: Number(ref[2]) - 1 });
      } else {
        tokens.push({ t: "fn", v: text.toUpperCase() });
      }
      i += text.length;
      continue;
    }
    if ("+-*/^&<>=".includes(char)) {
      const two = input.slice(i, i + 2);
      if (two === "<=" || two === ">=" || two === "<>") {
        tokens.push({ t: "op", v: two });
        i += 2;
      } else {
        tokens.push({ t: "op", v: char });
        i += 1;
      }
      continue;
    }
    if (char === "(") tokens.push({ t: "(" });
    else if (char === ")") tokens.push({ t: ")" });
    else if (char === "," || char === ";") tokens.push({ t: "," });
    else throw new Error(`Unexpected “${char}”`);
    i += 1;
  }
  return tokens;
}

type Lookup = (column: number, row: number) => CellValue;

function toNumber(value: CellValue | CellValue[]): number {
  if (Array.isArray(value)) return toNumber(value[0] ?? null);
  if (typeof value === "number") return value;
  if (value === null || value === "") return 0;
  const parsed = Number(String(value).replace(/[,\s\p{Sc}%]/gu, ""));
  if (Number.isNaN(parsed)) throw new Error("Not a number");
  return parsed;
}

function flatNumbers(values: (CellValue | CellValue[])[]): number[] {
  const out: number[] = [];
  for (const value of values) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (typeof item === "number") out.push(item);
      else if (typeof item === "string" && item.trim() !== "" && !Number.isNaN(Number(item.replace(/[,\s\p{Sc}%]/gu, "")))) {
        out.push(Number(item.replace(/[,\s\p{Sc}%]/gu, "")));
      }
    }
  }
  return out;
}

function parse(tokens: Token[], lookup: Lookup): CellValue {
  let pos = 0;
  const peek = () => tokens[pos];

  function primary(): CellValue | CellValue[] {
    const token = tokens[pos++];
    if (!token) throw new Error("Formula ends too early");
    if (token.t === "num") return token.v;
    if (token.t === "str") return token.v;
    if (token.t === "ref") return lookup(token.c, token.r);
    if (token.t === "range") {
      const values: CellValue[] = [];
      for (let r = Math.min(token.r1, token.r2); r <= Math.max(token.r1, token.r2); r++) {
        for (let c = Math.min(token.c1, token.c2); c <= Math.max(token.c1, token.c2); c++) values.push(lookup(c, r));
      }
      return values;
    }
    if (token.t === "op" && token.v === "-") return -toNumber(power() as CellValue);
    if (token.t === "op" && token.v === "+") return toNumber(power() as CellValue);
    if (token.t === "(") {
      const value = comparison();
      if (tokens[pos++]?.t !== ")") throw new Error("Missing )");
      return value;
    }
    if (token.t === "fn") {
      if (tokens[pos++]?.t !== "(") throw new Error(`${token.v} needs ( )`);
      const args: (CellValue | CellValue[])[] = [];
      if (peek()?.t !== ")") {
        args.push(argument());
        while (peek()?.t === ",") {
          pos += 1;
          args.push(argument());
        }
      }
      if (tokens[pos++]?.t !== ")") throw new Error("Missing )");
      return callFunction(token.v, args);
    }
    throw new Error("Unexpected symbol");
  }

  function argument(): CellValue | CellValue[] {
    if (peek()?.t === "range") return primary();
    return comparison();
  }

  function power(): CellValue | CellValue[] {
    let left = primary();
    while (peek()?.t === "op" && (peek() as { v: string }).v === "^") {
      pos += 1;
      left = Math.pow(toNumber(left), toNumber(primary()));
    }
    return left;
  }

  function term(): CellValue {
    let left = power() as CellValue;
    while (peek()?.t === "op" && ["*", "/"].includes((peek() as { v: string }).v)) {
      const op = (tokens[pos++] as { v: string }).v;
      const right = toNumber(power() as CellValue);
      if (op === "/" && right === 0) throw new Error("Division by zero");
      left = op === "*" ? toNumber(left) * right : toNumber(left) / right;
    }
    return left;
  }

  function sum(): CellValue {
    let left = term();
    while (peek()?.t === "op" && ["+", "-", "&"].includes((peek() as { v: string }).v)) {
      const op = (tokens[pos++] as { v: string }).v;
      const right = term();
      left = op === "&" ? `${left ?? ""}${right ?? ""}` : op === "+" ? toNumber(left) + toNumber(right) : toNumber(left) - toNumber(right);
    }
    return left;
  }

  function comparison(): CellValue {
    const left = sum();
    const token = peek();
    if (token?.t === "op" && ["=", "<", ">", "<=", ">=", "<>"].includes(token.v)) {
      pos += 1;
      const right = sum();
      const a = typeof left === "number" || typeof right === "number" ? toNumber(left) : String(left ?? "");
      const b = typeof left === "number" || typeof right === "number" ? toNumber(right) : String(right ?? "");
      const result =
        token.v === "=" ? a === b : token.v === "<>" ? a !== b : token.v === "<" ? a < b : token.v === ">" ? a > b : token.v === "<=" ? a <= b : a >= b;
      return result ? 1 : 0;
    }
    return left;
  }

  function callFunction(name: string, args: (CellValue | CellValue[])[]): CellValue {
    const numbers = () => flatNumbers(args);
    switch (name) {
      case "SUM":
        return numbers().reduce((a, b) => a + b, 0);
      case "AVERAGE":
      case "AVG": {
        const list = numbers();
        return list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0;
      }
      case "MIN":
        return numbers().length ? Math.min(...numbers()) : 0;
      case "MAX":
        return numbers().length ? Math.max(...numbers()) : 0;
      case "COUNT":
        return numbers().length;
      case "COUNTA":
        return args.flat().filter((value) => value !== null && value !== "").length;
      case "ROUND": {
        const digits = args[1] === undefined ? 0 : toNumber(args[1]);
        const factor = Math.pow(10, digits);
        return Math.round(toNumber(args[0] ?? 0) * factor) / factor;
      }
      case "ABS":
        return Math.abs(toNumber(args[0] ?? 0));
      case "IF": {
        const test = args[0];
        const truthy = typeof test === "string" ? test !== "" : toNumber(test ?? 0) !== 0;
        const pick = truthy ? args[1] : args[2];
        return Array.isArray(pick) ? (pick[0] ?? null) : (pick ?? null);
      }
      default:
        throw new Error(`Unknown function ${name}`);
    }
  }

  const value = comparison();
  if (pos < tokens.length) throw new Error("Unexpected symbol");
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

/** Evaluates every cell. Returns a grid of results with errors per cell. */
export function evaluateSheet(rows: string[][]): Evaluated[][] {
  const cache = new Map<string, Evaluated>();
  const visiting = new Set<string>();

  function raw(column: number, row: number): string {
    return rows[row]?.[column] ?? "";
  }

  function evaluate(column: number, row: number): Evaluated {
    const key = `${column}:${row}`;
    const cached = cache.get(key);
    if (cached) return cached;
    const input = raw(column, row);
    let result: Evaluated;
    if (!input.startsWith("=")) {
      const trimmed = input.trim();
      const numeric = trimmed !== "" && !Number.isNaN(Number(trimmed)) ? Number(trimmed) : null;
      result = { value: numeric ?? (trimmed === "" ? null : input), error: null };
    } else if (visiting.has(key)) {
      result = { value: null, error: "Circular reference" };
    } else {
      visiting.add(key);
      try {
        const value = parse(tokenize(input.slice(1)), (c, r) => {
          const inner = evaluate(c, r);
          if (inner.error) throw new Error(inner.error === "Circular reference" ? inner.error : `Error in ${columnLetter(c)}${r + 1}`);
          return inner.value;
        });
        result = { value: typeof value === "number" && !Number.isFinite(value) ? null : value, error: null };
      } catch (error) {
        result = { value: null, error: error instanceof Error ? error.message : "Bad formula" };
      }
      visiting.delete(key);
    }
    cache.set(key, result);
    return result;
  }

  return rows.map((cells, row) => cells.map((_, column) => evaluate(column, row)));
}
