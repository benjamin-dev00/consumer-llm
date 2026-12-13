import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE, validSession } from "../lib/auth.js";
import Search from "../components/Search.jsx";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export default async function Page() {
  if (!(await validSession((await cookies()).get(COOKIE)?.value)))
    redirect("/login");
  return <Search />;
}
