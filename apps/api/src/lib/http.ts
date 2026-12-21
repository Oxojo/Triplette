import type { Context } from "hono";
import type { ZodType, ZodTypeDef } from "zod";

export class HttpError extends Error {
  status: number;
  issues?: Array<{ path: string; message: string }>;

  constructor(
    status: number,
    message: string,
    issues?: Array<{ path: string; message: string }>,
  ) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.issues = issues;
  }
}

export async function parseBody<T>(
  c: Context,
  schema: ZodType<T, ZodTypeDef, unknown>,
): Promise<T> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    throw new HttpError(400, "リクエストボディが不正です");
  }

  const result = schema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
    throw new HttpError(400, issues[0]?.message ?? "入力内容を確認してください", issues);
  }
  return result.data;
}
