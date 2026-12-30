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
      setMessage({ kind: "ok", text: "Documents enregistrés. Votre dossier va être réexaminé." });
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
          Votre candidature a été refusée parce qu’un document demandé manquait ou ne convenait pas. Vous pouvez l’envoyer une seule fois (PDF, 5 Mo maximum)
          {deadline ? `, jusqu’au ${deadline}` : ""}. Votre dossier sera alors réexaminé.
        </p>
      </div>
      {fields.map((field) => (
        <label key={field.id} className="grid gap-1.5 text-sm font-medium">{field.label}{field.multiple && <span className="font-normal text-muted-foreground">{field.max} PDF maximum : les nouveaux remplacent tous les précédents.</span>}
          <input type="file" name={`field:${field.id}`} accept="application/pdf" multiple={field.multiple} required className={input} />
        </label>
      ))}
      {message && <p role={message.kind === "err" ? "alert" : "status"} className={message.kind === "err" ? "text-sm text-destructive" : "text-sm text-green-700"}>{message.text}</p>}
      <Button type="submit" disabled={busy} className="self-start rounded-xl">{busy ? "Envoi…" : "Envoyer les documents"}</Button>
    </form>
  );
}
