// Removed arbitrary server-side URL forwarding. BYOK requests are browser-direct.
export async function POST() {
  return Response.json({ error: "此代理已停用，请在创作台配置浏览器直连的兼容接口" }, { status: 410 });
}
