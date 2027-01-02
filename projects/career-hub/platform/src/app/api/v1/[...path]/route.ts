import { handle } from '@/server/routes';
export const maxDuration = 60;
const h = async (req: Request, { params }: { params: Promise<{ path: string[] }> }) => handle(req, (await params).path.map(decodeURIComponent));
export { h as GET, h as POST, h as PUT, h as PATCH, h as DELETE };
