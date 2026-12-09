// GET  /api/capture         -> { allowed }: may this user use AI capture? (the page asks first)
// POST /api/capture  { text } -> a proposal (contact fields, notes, activity, follow-up,
// possible existing matches). SAVES NOTHING; the review screen saves after confirmation.
// Both check the AI allowlist (canUseAI) on the server; hiding the form isn't enough.
import { z } from "zod";
import { readBody } from "@/lib/api";
import { AI_PILOT_MESSAGE, canUseAI, requireUser } from "@/lib/session";
import { ClaudeExtractionError, isClaudeConfigured } from "@/providers/anthropic";
import { captureService } from "@/services/capture.service";

const captureSchema = z.object({
  text: z.string({ message: "Type or dictate something first." }).trim().min(1, "Type or dictate something first.").max(20000, "That's too long. Keep it under 20,000 characters."),
});

export async function GET() {
  const user = await requireUser();
  if (user instanceof Response) return user;
  return Response.json({ allowed: canUseAI(user) });
}

export async function POST(request: Request) {
  const user = await requireUser();
  if (user instanceof Response) return user;

  // Allowlist check comes before reading the text or calling Claude.
  if (!canUseAI(user)) {
    return Response.json({ error: AI_PILOT_MESSAGE }, { status: 403 });
  }

  const body = await readBody(request, captureSchema);
  if (body instanceof Response) return body;

  if (!isClaudeConfigured()) {
    return Response.json({ error: "Voice capture isn't set up yet: ANTHROPIC_API_KEY is missing on the server." }, { status: 503 });
  }

  try {
    const proposal = await captureService.propose(user.id, body.text);
    return Response.json({ proposal });
  } catch (error) {
    if (error instanceof ClaudeExtractionError) {
      return Response.json({ error: error.message }, { status: 502 });
    }
    console.error("Capture failed:", error instanceof Error ? error.message : error);
    return Response.json({ error: "Couldn't reach Claude just now. Please try again in a moment." }, { status: 502 });
  }
}
