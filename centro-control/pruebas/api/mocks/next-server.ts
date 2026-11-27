export class NextResponse extends Response {
  static json(b: any, i?: any) { return new Response(JSON.stringify(b), { status: i?.status ?? 200, headers: { "content-type": "application/json" } }); }
}
