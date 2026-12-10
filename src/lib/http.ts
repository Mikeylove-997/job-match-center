export function errorResponse(status: 400 | 404 | 409 | 500, message: string) {
  return Response.json({ error: message }, { status });
}

export function firstIssueMessage(error: { issues: { message: string }[] }) {
  return error.issues[0]?.message ?? "Invalid input.";
}
