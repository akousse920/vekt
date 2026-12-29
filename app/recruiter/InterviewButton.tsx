"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CalendarBlankIcon } from "@phosphor-icons/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

type Initial = { date: string; time: string; location: string; details: string } | null;

export default function InterviewButton({ candidateId, initial, disabled }: { candidateId: string; initial: Initial; disabled?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/recruiter/interview/${candidateId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: form.get("date"), time: form.get("time"),
          location: form.get("location"), details: form.get("details"),
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(result.error ?? "Convocation impossible. Réessayez.");
        if (response.status === 502) router.refresh();
        return;
      }
      setOpen(false);
      router.refresh();
      toast.success(initial ? "Entretien modifié : le candidat a reçu la nouvelle date par e-mail." : "Convocation envoyée par e-mail au candidat.");
    } catch {
      setError("Connexion impossible. Réessayez.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" disabled={disabled} className="rounded-xl">
          <CalendarBlankIcon data-icon="inline-start" />
          {initial ? "Modifier l’entretien" : "Convoquer à un entretien"}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{initial ? "Modifier l’entretien" : "Convoquer à un entretien"}</DialogTitle>
          <DialogDescription>Le candidat reçoit aussitôt un e-mail avec la date, l’heure et le lieu. Ils figurent aussi sur sa page de suivi.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5"><Label htmlFor="interview-date">Date</Label><Input id="interview-date" name="date" type="date" required defaultValue={initial?.date} /></div>
            <div className="grid gap-1.5"><Label htmlFor="interview-time">Heure (Bénin)</Label><Input id="interview-time" name="time" type="time" required defaultValue={initial?.time} /></div>
          </div>
          <div className="grid gap-1.5"><Label htmlFor="interview-location">Lieu</Label><Input id="interview-location" name="location" required maxLength={300} placeholder="Ex. Siège, Porto-Novo, ou lien de visioconférence" defaultValue={initial?.location} /></div>
          <div className="grid gap-1.5">
            <Label htmlFor="interview-details">Informations utiles (facultatif)</Label>
            <textarea id="interview-details" name="details" rows={3} maxLength={1000} placeholder="Ex. Apportez une copie de vos diplômes. Demandez M. Adjovi à l’accueil." defaultValue={initial?.details} className="rounded-xl border border-input bg-background p-3 text-sm" />
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
            <Button type="submit" disabled={busy}>{busy ? "Envoi…" : initial ? "Enregistrer et prévenir" : "Envoyer la convocation"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
