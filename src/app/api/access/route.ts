/** Legacy visitor-code endpoint. It no longer accepts or verifies codes. */
export async function POST() {
  return Response.json({ error: 'Visitor codes are no longer used. Open /app.' }, { status: 410, headers: { 'Cache-Control': 'no-store' } });
}

export async function DELETE() {
  return Response.json({ error: 'Visitor sessions are no longer used.' }, { status: 410, headers: { 'Cache-Control': 'no-store' } });
}
