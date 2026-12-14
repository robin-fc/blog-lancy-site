const retired = () => Response.json({ error: "旧版云端接口已停用，请使用无需帐号的本地创作台并导出草稿备份" }, { status: 410 });
export async function GET() { return retired(); }
export async function PATCH() { return retired(); }
export async function DELETE() { return retired(); }
