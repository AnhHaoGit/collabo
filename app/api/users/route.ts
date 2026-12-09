import {auth} from "@/lib/auth";
import {jsonError} from "@/lib/api-response";
import {listPublicUsers} from "@/lib/db/users";
export async function GET(){const s=await auth();if(!s?.user)return jsonError("Sign in required.",401);return Response.json({users:await listPublicUsers()});}
