import NextAuth, { type DefaultSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { db } from "@/lib/db";
import { verifyOtp } from "@/lib/otp";
import { otpVerifySchema } from "@/lib/validation";

declare module "next-auth" {
  interface Session {
    user: { id: string; role: "USER" | "ADMIN"; phone: string } & DefaultSession["user"];
  }
  interface User {
    role?: "USER" | "ADMIN";
    phone?: string;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 30 * 24 * 3600 },
  trustHost: true,
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      id: "phone-otp",
      name: "Phone OTP",
      credentials: { phone: {}, code: {}, name: {} },
      async authorize(raw) {
        const parsed = otpVerifySchema.safeParse(raw);
        if (!parsed.success) return null;
        const { phone, code, name } = parsed.data;
        if (!(await verifyOtp(phone, code))) return null;
        const user = await db.user.upsert({
          where: { phone },
          update: {},
          create: {
            phone,
            name: name || "ضيف جمعية",
            credit: { create: {} },
            kyc: { create: {} },
          },
        });
        await db.auditLog.create({ data: { actorId: user.id, action: "auth.login", entity: "User", entityId: user.id } });
        return { id: user.id, name: user.name, role: user.role, phone: user.phone };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.uid = user.id;
        token.role = user.role ?? "USER";
        token.phone = user.phone;
      }
      return token;
    },
    session({ session, token }) {
      session.user.id = token.uid as string;
      session.user.role = (token.role as "USER" | "ADMIN") ?? "USER";
      session.user.phone = (token.phone as string) ?? "";
      return session;
    },
  },
});

/** Server-side guard: returns the session user or null. */
export async function currentUser() {
  const s = await auth();
  return s?.user?.id ? s.user : null;
}
