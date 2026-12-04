"use client";

import Link from "next/link";
import { Suspense, useActionState, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  forgotPassword,
  login,
  signup,
  verifySignupOtp,
  resendSignupOtp,
  type ForgotState,
  type LoginState,
  type SignupState,
} from "./actions";

type Mode = "signin" | "signup" | "forgot";

function ForgotForm({ onBack }: { onBack: () => void }) {
  const [state, formAction, pending] = useActionState<ForgotState, FormData>(forgotPassword, {});
  return (
    <form action={formAction} className="space-y-4">
      <p className="text-sm text-slate-600">Enter your email. We will send you a link to set a new password.</p>
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Email</span>
        <input name="email" type="email" required autoComplete="email" className={input} />
      </label>
      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state.success && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-indigo-600 py-2.5 font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
      >
        {pending ? "Sending..." : "Send reset link"}
      </button>
      <button type="button" onClick={onBack} className="w-full text-center text-sm text-indigo-600 hover:underline">
        ← Back to sign in
      </button>
    </form>
  );
}

const input =
  "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500";

function SignInForm() {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(login, {});

  return (
    <form action={formAction} className="space-y-4">
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Email</span>
        <input name="email" type="email" required autoComplete="email" className={input} />
      </label>

      <label className="block">
        <span className="text-sm font-medium text-slate-700">Password</span>
        <input name="password" type="password" required autoComplete="current-password" className={input} />
      </label>

      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-indigo-600 py-2.5 font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
      >
        {pending ? "Signing in..." : "Sign In as Admin"}
      </button>
    </form>
  );
}

function SignUpForm({ onRestart }: { onRestart: () => void }) {
  const [state, formAction, pending] = useActionState<SignupState, FormData>(signup, {});
  const [verifyState, verifyAction, verifying] = useActionState<SignupState, FormData>(verifySignupOtp, {});
  const [resendState, resendAction, resending] = useActionState<SignupState, FormData>(resendSignupOtp, {});
  const email = state.email ?? verifyState.email ?? resendState.email ?? "";

  if (state.otpSent || verifyState.error || resendState.otpSent) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-slate-600">{resendState.success ?? state.success ?? `Enter the one-time code sent to ${email}.`}</p>
        <form action={verifyAction} className="space-y-4">
          <input type="hidden" name="email" value={email} />
          <label className="block">
            <span className="text-sm font-medium text-slate-700">6-digit verification code</span>
            <input
              name="token"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              pattern="[0-9]{6}"
              minLength={6}
              maxLength={6}
              placeholder="••••••"
              title="Enter the 6-digit code from your email"
              onInput={(e) => (e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "").slice(0, 6))}
              className={`${input} text-center text-2xl font-semibold tracking-[0.5em]`}
            />
          </label>
          {verifyState.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{verifyState.error}</p>}
          <button type="submit" disabled={verifying} className="w-full rounded-lg bg-indigo-600 py-2.5 font-semibold text-white hover:bg-indigo-500 disabled:opacity-60">
            {verifying ? "Verifying…" : "Verify & Open Admin Panel"}
          </button>
        </form>
        {resendState.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{resendState.error}</p>}
        <form action={resendAction}>
          <input type="hidden" name="email" value={email} />
          <button type="submit" disabled={resending} className="w-full text-center text-sm text-indigo-600 hover:underline disabled:opacity-60">
            {resending ? "Sending…" : "Resend verification code"}
          </button>
        </form>
        <button type="button" onClick={onRestart} className="w-full text-center text-sm text-slate-500 hover:text-indigo-600 hover:underline">
          ← Use a different email
        </button>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Full Name</span>
        <input name="full_name" required maxLength={100} autoComplete="name" className={input} />
      </label>
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Email</span>
        <input name="email" type="email" required autoComplete="email" className={input} />
      </label>
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Password (min 8)</span>
        <input name="password" type="password" required minLength={8} autoComplete="new-password" className={input} />
      </label>
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Confirm Password</span>
        <input name="confirm" type="password" required minLength={8} autoComplete="new-password" className={input} />
      </label>
      {state.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state.success && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.success}</p>}
      <button type="submit" disabled={pending} className="w-full rounded-lg bg-indigo-600 py-2.5 font-semibold text-white hover:bg-indigo-500 disabled:opacity-60">
        {pending ? "Creating account…" : "Create Admin Account"}
      </button>
      <p className="text-center text-xs text-slate-500">We will email you a 6-digit code. Enter it to verify your email and open the Admin Panel.</p>
    </form>
  );
}

function AuthCard() {
  const params = useSearchParams();
  const [mode, setMode] = useState<Mode>("signin");
  const [signupKey, setSignupKey] = useState(0);

  const linkExpired = params.get("error") === "link_expired";
  const isSignup = mode === "signup";

  return (
    <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-xl space-y-6">
      <div className="text-center">
        <div className="text-5xl">📢</div>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">
          {mode === "forgot" ? "Reset Password" : isSignup ? "Admin Sign Up" : "Admin Sign In"}
        </h1>
        <p className="text-sm text-slate-500">Smart Notice Board · Admin Portal</p>
      </div>

      {linkExpired && mode === "signin" && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          That email link has expired or was already used. Please request a new one.
        </p>
      )}

      {/* key badalne se tab switch pe purana error saaf ho jata hai */}
      {mode === "forgot" ? (
        <ForgotForm onBack={() => setMode("signin")} />
      ) : isSignup ? (
        <SignUpForm key={signupKey} onRestart={() => setSignupKey((k) => k + 1)} />
      ) : (
        <>
          <SignInForm />
          <button
            type="button"
            onClick={() => setMode("forgot")}
            className="-mt-3 block w-full text-center text-sm text-slate-500 hover:text-indigo-600 hover:underline"
          >
            Forgot password?
          </button>
        </>
      )}

      {mode === "signin" && (
        <div className="space-y-3">
          <p className="text-center text-sm text-slate-500">Need an account?{" "}
            <button type="button" onClick={() => setMode("signup")} className="font-medium text-indigo-600 hover:underline">Admin Sign Up</button>
          </p>
        </div>
      )}
      {mode === "signup" && <p className="text-center text-sm text-slate-500">Already have an account?{" "}<button type="button" onClick={() => setMode("signin")} className="font-medium text-indigo-600 hover:underline">Admin Sign In</button></p>}
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-4 p-4">
      <Suspense>
        <AuthCard />
      </Suspense>
      <Link href="/" className="text-sm text-slate-400 hover:text-white">
        ← Back to home
      </Link>
    </main>
  );
}
