"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { AUTH_MESSAGES, login, tooManyMessage } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/errors";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

// Design: shadcn login-02 block. GitHub login and "Sign up" removed
// (accounts are created by an admin). "Forgot password" → /forgot-password.
export function LoginForm({
  className,
  ...props
}: React.ComponentProps<"form">) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    try {
      await login(String(form.get("email")), String(form.get("password")));
    } catch (error) {
      // Don't leave the button stuck on "Connexion…"
      setPending(false);
      toast.error(loginErrorMessage(error));
      return;
    }
    const next = searchParams.get("next");
    router.push(next?.startsWith("/dashboard") ? next : "/dashboard");
    router.refresh();
  }

  return (
    <form
      onSubmit={onSubmit}
      className={cn("flex flex-col gap-6", className)}
      {...props}
    >
      <FieldGroup>
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="text-2xl font-bold">Connexion à votre compte</h1>
          <p className="text-sm text-balance text-muted-foreground">
            Saisissez votre e-mail pour accéder au tableau de bord
          </p>
        </div>
        <Field>
          <FieldLabel htmlFor="email">E-mail</FieldLabel>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="vous@entreprise.com"
            required
          />
        </Field>
        <Field>
          <div className="flex items-center">
            <FieldLabel htmlFor="password">Mot de passe</FieldLabel>
            <Link
              href="/forgot-password"
              className="ml-auto text-sm underline-offset-4 hover:underline"
            >
              Mot de passe oublié&nbsp;?
            </Link>
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </Field>
        <Field>
          <Button type="submit" disabled={pending}>
            {pending ? "Connexion…" : "Se connecter"}
          </Button>
          <FieldDescription className="text-center">
            Les comptes sont créés par un administrateur.
          </FieldDescription>
        </Field>
      </FieldGroup>
    </form>
  );
}

/** The API answers in English: show the person a French message. */
function loginErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return AUTH_MESSAGES.generic;
  if (error.status === 0) return AUTH_MESSAGES.network;
  if (error.status === 429) return tooManyMessage(error.retryAfter);
  // 400 (e-mail badly written, empty field) and 401 (wrong e-mail or password):
  // same message, so the page never tells whether an account exists.
  if (error.status === 400 || error.status === 401) return AUTH_MESSAGES.badLogin;
  return error.status >= 500 ? AUTH_MESSAGES.server : AUTH_MESSAGES.generic;
}
