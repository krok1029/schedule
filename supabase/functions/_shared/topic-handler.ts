import { inspectTopicName } from "../../../packages/domain/src/topic-name.ts";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
const url = Deno.env.get("SUPABASE_URL");
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

export function topicHandler(operation: "create" | "rename") {
  return async (request: Request) => {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers });
    }
    if (request.method !== "POST") {
      return reply({}, 405);
    }
    const authorization = request.headers.get("authorization");
    if (!authorization) {
      return reply({}, 401);
    }
    try {
      const user = await fetch(url + "/auth/v1/user", {
        headers: { apikey: key, Authorization: authorization },
      });
      if (!user.ok) {
        return reply({}, 401);
      }
      const { id } = await user.json();
      const input = await request.json().catch(() => null);
      if (!id || typeof input?.name !== "string" || input.ownerId !== id) {
        return reply({}, 400);
      }
      const { name, problem } = inspectTopicName(input.name);
      if (problem) {
        return reply({ problem }, 400);
      }
      const rename = operation === "rename";
      const target = new URL(url + "/rest/v1/topics?select=id,name");
      if (rename) {
        if (
          typeof input.topicId !== "string" ||
          !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(input.topicId)
        ) {
          return reply({}, 400);
        }
        target.searchParams.set("owner_id", "eq." + id);
        target.searchParams.set("id", "eq." + input.topicId);
      }
      const result = await fetch(target, {
        method: rename ? "PATCH" : "POST",
        headers: {
          apikey: key,
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify(rename ? { name } : { owner_id: id, name }),
      });
      const data = await result.json();
      if (result.status === 409 && data.code === "23505") {
        return reply({ problem: "duplicate" });
      }
      if (!result.ok) {
        return reply({}, 502);
      }
      return data.length === 1 ? reply(data[0]) : reply({}, 404);
    } catch {
      return reply({}, 500);
    }
  };
}
