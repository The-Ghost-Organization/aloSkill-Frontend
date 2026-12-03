// import { config as envConfig } from "@/config/env";
// import { authService } from "@/lib/api/auth.service.ts";
// import { type UserRole } from "@/types/next-auth.js";
// import { jwtDecode } from "jwt-decode";
// import NextAuth, { type NextAuthOptions, type User } from "next-auth";
// import CredentialsProvider from "next-auth/providers/credentials";
// import GoogleProvider from "next-auth/providers/google";

// type RefreshResponseType = ReturnType<typeof authService.refreshToken>;
// type RefreshResolvedType = Awaited<RefreshResponseType>;

// const refreshCache = new Map<
//   string,
//   {
//     promise: RefreshResponseType;
//     timestamp: number;
//     result?: RefreshResolvedType;
//   }
// >();
// const REFRESH_CACHE_TTL_MS = 3000;

// const getRefreshedTokens = async (refreshToken: string): Promise<RefreshResolvedType> => {
//   const now = Date.now();
//   const existing = refreshCache.get(refreshToken);

//   if (existing) {
//     if (existing.result && now - existing.timestamp < REFRESH_CACHE_TTL_MS) {
//       return existing.result;
//     }

//     return existing.promise;
//   }

//   const promise = authService.refreshToken(refreshToken);
//   refreshCache.set(refreshToken, { promise, timestamp: now });

//   try {
//     const result = await promise;
//     refreshCache.set(refreshToken, {
//       promise: Promise.resolve(result),
//       timestamp: Date.now(),
//       result,
//     });

//     return result;
//   } catch (error) {
//     refreshCache.delete(refreshToken);
//     throw error;
//   } finally {
//     setTimeout(() => {
//       const entry = refreshCache.get(refreshToken);
//       if (entry && Date.now() - entry.timestamp >= REFRESH_CACHE_TTL_MS) {
//         refreshCache.delete(refreshToken);
//       }
//     }, REFRESH_CACHE_TTL_MS);
//   }
// };

// export const authOptions: NextAuthOptions = {
//   providers: [
//     CredentialsProvider({
//       id: "credentials",
//       name: "Email and Password",
//       credentials: {
//         email: { label: "Email", type: "email" },
//         password: { label: "Password", type: "password" },
//       },
//       async authorize(credentials, req): Promise<User | null> {
//         // console.log("Credials Request : ", req);
//         if (!credentials?.email || !credentials?.password) {
//           throw new Error("Email and password required");
//         }

//         const { email, password } = credentials;

//         const apiRes = await authService.login({ email, password });

//         if (!apiRes.success) {
//           throw new Error(apiRes.message);
//         }

//         const user = apiRes.data;

//         if (!user) {
//           throw new Error(apiRes.message || "Authentication failed");
//         }

//         try {
//           return {
//             id: user.id,
//             email: user.email,
//             name: user.displayName,
//             role: user.role,
//             profilePicture: user.profilePicture as string,
//             accessToken: user.accessToken,
//             refreshToken: user.refreshToken,
//           };
//         } catch (error: unknown) {
//           if (error instanceof Error) {
//             throw new Error(error.message || "Authentication failed");
//           }
//           throw new Error("Authentication failed");
//         }
//       },
//     }),

//     GoogleProvider({
//       clientId: envConfig.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
//       clientSecret: envConfig.NEXT_PUBLIC_GOOGLE_CLIENT_SECRET,
//       authorization: {
//         params: {
//           prompt: "consent",
//           access_type: "offline",
//           response_type: "code",
//         },
//       },
//     }),
//   ],

//   session: {
//     strategy: "jwt",
//     maxAge: 7 * 24 * 60 * 60,
//     updateAge: 15 * 60,
//   },

//   jwt: {
//     maxAge: 15 * 60,
//   },

//   pages: {
//     signIn: "/auth/signin",
//     error: "/auth/error",
//   },

//   callbacks: {
//     async signIn({ user, account, profile }) {
//       if (account?.provider !== "google") return true;

//       try {
//         const userFromDB = await authService.login({
//           email: user.email,
//           googleId: profile?.sub as string,
//         });

//         let result;
//         if (!userFromDB.success) {
//           const registerResponse = await authService.register({
//             displayName: profile?.name || "",
//             email: user.email,
//             phoneNumber: "01332446466",
//             gender: "MALE",
//             googleId: profile?.sub || account.providerAccountId || "",
//             avatarUrl: user?.image ?? null,
//           });

//           if (!registerResponse.success) {
//             result = {
//               success: false,
//               message: `Registration failed for ${user.email}`,
//               data: null,
//             };
//             // return "/auth/error?error=AutoRegisterFailed";
//             return `/auth/signin?error=${registerResponse.message}`;
//           }

//           result = registerResponse.data;
//         } else {
//           result = userFromDB.data;
//         }

//         if (result) {
//           user.id = result.id;
//           user.email = result.email;
//           user.role = result.role;
//           user.name = result.displayName;
//           user.profilePicture = result.profilePicture ?? "";
//           user.accessToken = result.accessToken;
//           user.refreshToken = result.refreshToken;

//           return true;
//         }

//         // console.error(`Backend login/register failed for ${user.email}`);
//         return "/auth/error?error=GoogleAuthFailed";
//       } catch (_error) {
//         // console.error("Error during Google sign-in:", error);
//         return "/auth/error?error=VerificationFailed";
//       }
//     },

//     async jwt({ token, user, account }) {
//       if (token["accessToken"]) {
//         const decodedToken = jwtDecode(token["accessToken"] as string);
//         if (decodedToken.exp) {
//           token["accessTokenExpires"] = decodedToken.exp * 1000;
//         } else {
//           token["accessTokenExpires"] = Date.now() + 15 * 60 * 1000;
//         }
//       }
//       if (user && account) {
//         token["id"] = user.id;
//         token["accessToken"] = user.accessToken;
//         token["refreshToken"] = user.refreshToken;
//         token["name"] = user.name as string;
//         token["email"] = user.email as string;
//         token["role"] = user.role;
//         token["profilePicture"] = user.profilePicture;
//       }

//       // Check if access token needs refresh (with 1-minute buffer)
//       const shouldRefresh =
//         token["accessTokenExpires"] && Date.now() > Number(token["accessTokenExpires"]) - 60 * 1000;

//       if (shouldRefresh) {
//         try {
//           const refreshTokenValue = token["refreshToken"] as string;
//           const refreshResponse = await getRefreshedTokens(refreshTokenValue);

//           if (refreshResponse.success) {
//             token["accessToken"] = refreshResponse.data?.accessToken;
//             token["refreshToken"] = refreshResponse.data?.refreshToken;

//             const decodedNewToken = jwtDecode(token["accessToken"] as string);
//             if (decodedNewToken.exp) {
//               token["accessTokenExpires"] = decodedNewToken.exp * 1000;
//             } else {
//               token["accessTokenExpires"] = Date.now() + 15 * 60 * 1000;
//             }
//           } else {
//             token["error"] = "RefreshAccessTokenError";
//             return {
//               ...token,
//               error: "RefreshAccessTokenError",
//               accessToken: null,
//             };
//           }
//         } catch (error) {
//           // console.error("Error refreshing access token:", error);
//           token["error"] = "RefreshAccessTokenError";
//         }
//       }

//       return token;
//     },

//     async session({ session, token }) {
//       if (token && session.user) {
//         session.user = {
//           ...session.user,
//           id: token["id"] as string,
//           role: token["role"] as [UserRole],
//           profilePicture:
//             typeof token["profilePicture"] === "string" ? token["profilePicture"] : null,
//         };
//         session.accessToken = token["accessToken"] as string;
//         if (token["error"]) {
//           session.error = (token["error"] as string) || null;
//         }
//       }

//       return session;
//     },

//     async redirect({ url, baseUrl }) {
//       if (url.startsWith("/")) return `${baseUrl}${url}`;
//       if (new URL(url).origin === baseUrl) return url;
//       return baseUrl;
//     },
//   },

//   events: {
//     async signIn({ user, account }) {
//       // console.log(`✅ User ${user.email} signed in via ${account?.provider}`);
//     },

//     async signOut({ token }) {
//       // console.log("signOut method triggered", token);
//     },
//   },
//   secret: envConfig.NEXTAUTH_SECRET,

//   // debug: envConfig.NODE_ENV === "development",
// };

// const handler = NextAuth(authOptions);
// export { handler as GET, handler as POST };

import { config as envConfig } from "@/config/env";
import { authService } from "@/lib/api/auth.service.ts";
import { openGoogleSignupTicket, sealGoogleSignupTicket } from "@/lib/auth/googleSignupTicket";
import { type UserRole } from "@/types/next-auth.js";
import { jwtDecode } from "jwt-decode";
import NextAuth, { type NextAuthOptions, type User } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";

type RefreshResponseType = ReturnType<typeof authService.refreshToken>;
type RefreshResolvedType = Awaited<RefreshResponseType>;

const refreshCache = new Map<
  string,
  {
    promise: RefreshResponseType;
    timestamp: number;
    result?: RefreshResolvedType;
  }
>();
const REFRESH_CACHE_TTL_MS = 3000;

const getRefreshedTokens = async (refreshToken: string): Promise<RefreshResolvedType> => {
  const now = Date.now();
  const existing = refreshCache.get(refreshToken);

  if (existing) {
    if (existing.result && now - existing.timestamp < REFRESH_CACHE_TTL_MS) {
      return existing.result;
    }
    return existing.promise;
  }

  const promise = authService.refreshToken(refreshToken);
  refreshCache.set(refreshToken, { promise, timestamp: now });

  try {
    const result = await promise;
    refreshCache.set(refreshToken, {
      promise: Promise.resolve(result),
      timestamp: Date.now(),
      result,
    });
    return result;
  } catch (error) {
    refreshCache.delete(refreshToken);
    throw error;
  } finally {
    setTimeout(() => {
      const entry = refreshCache.get(refreshToken);
      if (entry && Date.now() - entry.timestamp >= REFRESH_CACHE_TTL_MS) {
        refreshCache.delete(refreshToken);
      }
    }, REFRESH_CACHE_TTL_MS);
  }
};

// Bangladeshi mobile number: 01XXXXXXXXX, optionally prefixed with 88 or +88.
const BD_PHONE_REGEX = /^(?:\+?88)?01[3-9]\d{8}$/;
const normalizeBdPhone = (value: string | undefined): string => (value ?? "").replace(/[\s-]/g, "");

// Server-only: never prefix this with NEXT_PUBLIC_, or it ships to the browser.
const googleClientSecret = process.env["GOOGLE_CLIENT_SECRET"];
if (!googleClientSecret) {
  console.warn("GOOGLE_CLIENT_SECRET is not set; Google sign-in is disabled.");
}

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      id: "credentials",
      name: "Email and Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        role: { label: "Role", type: "text" },
      },
      async authorize(credentials): Promise<User | null> {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email and password required");
        }
        const loginFn = credentials.role === "admin" ? authService.loginAdmin : authService.login;

        const apiRes = await loginFn({
          email: credentials.email,
          password: credentials.password,
        });

        if (!apiRes.success || !apiRes.data) {
          throw new Error(apiRes.message || "Authentication failed");
        }

        const user = apiRes.data;

        return {
          id: user.id,
          email: user.email,
          name: user.displayName,
          role: user.role,
          profilePicture: user.profilePicture as string,
          accessToken: user.accessToken,
          refreshToken: user.refreshToken,
        };
      },
    }),

    // Finishes a first-time Google sign-up from /auth/google-complete:
    // creates the account with the phone and gender the user entered.
    CredentialsProvider({
      id: "google-signup",
      name: "Complete Google sign-up",
      credentials: {
        ticket: { label: "Ticket", type: "text" },
        displayName: { label: "Name", type: "text" },
        phoneNumber: { label: "Phone", type: "tel" },
        gender: { label: "Gender", type: "text" },
      },
      async authorize(credentials): Promise<User | null> {
        const ticket = openGoogleSignupTicket(credentials?.ticket);
        if (!ticket) {
          throw new Error(
            "Your Google sign-up session expired. Please continue with Google again."
          );
        }

        const displayName = credentials?.displayName?.trim() ?? "";
        const phoneNumber = normalizeBdPhone(credentials?.phoneNumber);
        const gender = credentials?.gender;
        if (displayName.length < 3) throw new Error("Name must be at least 3 characters.");
        if (!BD_PHONE_REGEX.test(phoneNumber)) {
          throw new Error("Enter a valid Bangladeshi mobile number, e.g. 01XXXXXXXXX.");
        }
        if (gender !== "MALE" && gender !== "FEMALE") throw new Error("Please select your gender.");

        const apiRes = await authService.register({
          displayName,
          email: ticket.email,
          phoneNumber,
          gender,
          googleIdToken: ticket.idToken,
          avatarUrl: ticket.picture,
        });

        if (!apiRes.success || !apiRes.data) {
          throw new Error(apiRes.message || "Could not create your account.");
        }

        const created = apiRes.data;
        return {
          id: created.id,
          email: created.email,
          name: created.displayName,
          role: created.role,
          profilePicture: created.profilePicture as string,
          accessToken: created.accessToken,
          refreshToken: created.refreshToken,
        };
      },
    }),

    ...(googleClientSecret
      ? [
          GoogleProvider({
            clientId: envConfig.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
            clientSecret: googleClientSecret,
            authorization: {
              params: {
                prompt: "consent",
                access_type: "offline",
                response_type: "code",
              },
            },
          }),
        ]
      : []),
  ],

  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60,
    updateAge: 15 * 60,
  },

  cookies: {
    sessionToken: {
      name:
        process.env.NODE_ENV === "production"
          ? "__Secure-next-auth.session-token"
          : "next-auth.session-token",
      options: {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
        maxAge: undefined,
      },
    },
  },

  pages: {
    signIn: "/auth/signin",
    error: "/auth/error",
  },

  callbacks: {
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") return true;

      // The API only trusts a Google sign-in it can verify with this signed token.
      const googleIdToken = account.id_token;
      if (!googleIdToken) {
        return "/auth/signin?error=GoogleTokenMissing";
      }

      try {
        const userFromDB = await authService.login({
          email: user.email,
          googleId: profile?.sub as string,
          googleIdToken,
        });

        let result;
        if (!userFromDB.success) {
          if (!userFromDB?.message?.includes("User does not exist")) {
            return `/auth/signin?error=${userFromDB.message}`;
          }
          // First Google sign-in: collect the real phone number and gender
          // before creating the account (see the "google-signup" provider).
          const ticket = sealGoogleSignupTicket({
            idToken: googleIdToken,
            email: user.email ?? "",
            name: profile?.name ?? user.name ?? "",
            picture: user.image ?? null,
          });
          return `/auth/google-complete?ticket=${encodeURIComponent(ticket)}`;
        } else {
          result = userFromDB.data;
        }

        if (result) {
          user.id = result.id;
          user.email = result.email;
          user.role = result.role;
          user.name = result.displayName;
          user.profilePicture = result.profilePicture ?? "";
          user.accessToken = result.accessToken;
          user.refreshToken = result.refreshToken;
          return true;
        }

        return "/auth/error?error=GoogleAuthFailed";
      } catch (_error) {
        return "/auth/error?error=VerificationFailed";
      }
    },

    async jwt({ token, user }) {
      const now = Date.now();

      if (user) {
        token["id"] = user.id;
        token["accessToken"] = user.accessToken;
        token["refreshToken"] = user.refreshToken;
        token["name"] = user.name as string;
        token["email"] = user.email as string;
        token["role"] = user.role;
        token["profilePicture"] = user.profilePicture;
        token["loginTime"] = now;

        if (user.accessToken) {
          try {
            const decodedToken: { exp?: number } = jwtDecode(user.accessToken);
            token["accessTokenExpires"] = decodedToken.exp
              ? decodedToken.exp * 1000
              : now + 15 * 60 * 1000;
          } catch {
            token["accessTokenExpires"] = now + 15 * 60 * 1000;
          }
        }
        return token;
      }

      const isAdmin = Array.isArray(token["role"])
        ? token["role"].includes("ADMIN")
        : token["role"] === "ADMIN";

      const loginTime = (token["loginTime"] as number) || 0;
      const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

      if (isAdmin && now - loginTime > TWENTY_FOUR_HOURS_MS) {
        return { ...token, error: "AdminSessionExpired", accessToken: null };
      }

      const shouldRefresh =
        token["accessTokenExpires"] && now > Number(token["accessTokenExpires"]) - 60 * 1000;

      if (shouldRefresh) {
        try {
          const refreshTokenValue = token["refreshToken"] as string;
          const refreshResponse = await getRefreshedTokens(refreshTokenValue);

          if (refreshResponse?.success && refreshResponse.data) {
            token["accessToken"] = refreshResponse.data.accessToken;
            token["refreshToken"] = refreshResponse.data.refreshToken || token["refreshToken"];

            const decodedNewToken: { exp?: number } = jwtDecode(refreshResponse.data.accessToken);
            token["accessTokenExpires"] = decodedNewToken.exp
              ? decodedNewToken.exp * 1000
              : now + 15 * 60 * 1000;
            delete token["error"];
          } else {
            return { ...token, error: "RefreshAccessTokenError", accessToken: null };
          }
        } catch (error) {
          return { ...token, error: "RefreshAccessTokenError", accessToken: null };
        }
      }

      return token;
    },

    async session({ session, token }) {
      if (token && session.user) {
        session.user = {
          ...session.user,
          id: token["id"] as string,
          role: token["role"] as UserRole[],
          profilePicture:
            typeof token["profilePicture"] === "string" ? token["profilePicture"] : null,
        };

        session.accessToken = token["accessToken"] as string;

        if (token["error"]) {
          session.error = token["error"] as string;
        }
      }

      return session;
    },

    async redirect({ url, baseUrl }) {
      if (url.startsWith("/")) return `${baseUrl}${url}`;
      if (new URL(url).origin === baseUrl) return url;
      return baseUrl;
    },
  },

  secret: envConfig.NEXTAUTH_SECRET,
};

const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };
