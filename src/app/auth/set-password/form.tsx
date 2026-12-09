"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button, Field, Input } from "@/components/ui";

export function SetPasswordForm() {
  const router = useRouter();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pw.length < 10) return setError("10 caractères minimum.");
    if (pw !== pw2) return setError("Les deux mots de passe diffèrent.");
    setLoading(true);
    const { error } = await createClient().auth.updateUser({ password: pw });
    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }
    router.replace("/");
    router.refresh();
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Nouveau mot de passe" hint="10 caractères min.">
        <Input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} required />
      </Field>
      <Field label="Confirmation">
        <Input type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} required />
      </Field>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>Enregistrer et entrer</Button>
    </form>
  );
}
