"use client";

import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

type FileField = { id: string; label: string; multiple: boolean; max: number };

export default function DossierUpdateForm({ token, fields, deadline }: { token: string; fields: FileField[]; deadline: string | null }) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/dossier/${token}`, { method: "POST", body: new FormData(event.currentTarget) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setMessage({ kind: "err", text: result.error ?? "Envoi impossible. Réessayez." });
        return;
      }
      formRef.current?.reset();
      setMessage({ kind: "ok", text: result.reopened
        ? "Documents enregistrés. Votre dossier va être réexaminé par le recruteur."
        : "Documents enregistrés. Ils remplacent les précédents." });
      router.refresh();
    } catch {
      setMessage({ kind: "err", text: "Connexion impossible. Réessayez." });
    } finally {
      setBusy(false);
    }
  }

  const input = "block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-primary/10 file:px-3 file:py-2 file:text-sm file:font-medium file:text-primary";
  return (
    <form ref={formRef} onSubmit={submit} className="flex flex-col gap-4 rounded-xl border border-[#d8e0e8] p-5">
      <div>
        <h2 className="font-semibold">Compléter mon dossier</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Remplacez un document manquant ou erroné (PDF, 5 Mo maximum). Vos réponses aux questions ne peuvent pas être modifiées.
          {deadline && ` Possible jusqu’au ${deadline}.`}
        </p>
      </div>
      <label className="grid gap-1.5 text-sm font-medium">CV
        <input type="file" name="resume" accept="application/pdf" className={input} />
      </label>
      {fields.map((field) => (
        <label key={field.id} className="grid gap-1.5 text-sm font-medium">{field.label}{field.multiple && <span className="font-normal text-muted-foreground">{field.max} PDF maximum : les nouveaux remplacent tous les précédents.</span>}
          <input type="file" name={`field:${field.id}`} accept="application/pdf" multiple={field.multiple} className={input} />
        </label>
      ))}
      {message && <p role={message.kind === "err" ? "alert" : "status"} className={message.kind === "err" ? "text-sm text-destructive" : "text-sm text-green-700"}>{message.text}</p>}
      <Button type="submit" disabled={busy} className="self-start rounded-xl">{busy ? "Envoi…" : "Envoyer les documents"}</Button>
    </form>
  );
}
