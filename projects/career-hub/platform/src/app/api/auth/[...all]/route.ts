import { auth } from '@/server/auth';
const h = (req: Request) => auth().handler(req);
export { h as GET, h as POST };
