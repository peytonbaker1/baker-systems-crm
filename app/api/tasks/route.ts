// GET  /api/tasks?status=open&contactId=...  -> the signed-in user's tasks
// POST /api/tasks                            -> create a task
import { badRequest, isUuid, notFound, readBody } from "@/lib/api";
import { requireUser } from "@/lib/session";
import { taskCreateSchema } from "@/lib/validation";
import { tasksService } from "@/services/tasks.service";

export async function GET(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const query = new URL(request.url).searchParams;
  const status = query.get("status") || undefined;
  const contactId = query.get("contactId");
  if (status !== undefined && status !== "open" && status !== "done") {
    return badRequest("status must be open or done.");
  }
  if (contactId && !isUuid(contactId)) return badRequest("contactId must be a valid id.");

  const tasks = await tasksService.list(user.id, {
    status,
    contactId: contactId ?? undefined,
  });
  return Response.json({ tasks });
}

export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  const body = await readBody(request, taskCreateSchema);
  if (body instanceof Response) return body;

  const task = await tasksService.create(user.id, body);
  if (!task) return notFound("Contact");
  return Response.json({ task }, { status: 201 });
}
