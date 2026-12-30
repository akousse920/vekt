import { cn } from "@/lib/utils";

type DuplicatePolicy = "BLOCK" | "REJECT_ALL" | "ALLOW";

export const RECRUITMENT_STEPS = [
  ["Dépôt de la candidature", "Vous recevez un e-mail de confirmation avec un lien privé pour suivre votre dossier."],
  ["Vérification des critères", "Vos réponses sont comparées aux critères de l’offre. Si l’une ne correspond pas, la candidature est refusée et le motif vous est indiqué."],
  ["Étude du dossier", "Nous étudions les candidatures qui remplissent les critères."],
  ["Entretien", "Les candidats présélectionnés sont convoqués par e-mail, avec la date et le lieu de l’entretien."],
  ["Réponse finale", "La décision vous est communiquée par e-mail."],
] as const;

/** How the recruitment unfolds, shown next to the job description. */
export default function RecruitmentSteps({ duplicatePolicy, className }: { duplicatePolicy?: DuplicatePolicy; className?: string }) {
  return (
    <section aria-label="Déroulement du recrutement" className={cn("rounded-2xl border border-[#d8e0e8] bg-white p-5 shadow-sm sm:p-6", className)}>
      <h2 className="text-lg font-bold">Déroulement du recrutement</h2>
      <ol className="mt-5">
        {RECRUITMENT_STEPS.map(([title, text], index) => (
          <li key={title} className="relative flex gap-4 pb-5 last:pb-0">
            {index < RECRUITMENT_STEPS.length - 1 && <span aria-hidden className="absolute left-3.5 top-8 bottom-1 w-px bg-[#d6e2f0]" />}
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#0b2d5c] text-xs font-bold text-white">{index + 1}</span>
            <span className="pt-0.5 text-sm"><span className="font-semibold text-[#0b2d5c]">{title}</span><span className="mt-0.5 block text-muted-foreground">{text}</span></span>
          </li>
        ))}
      </ol>
      {duplicatePolicy && duplicatePolicy !== "ALLOW" && (
        <p className="mt-4 rounded-xl border border-[#e8d3b5] bg-[#fff9ef] p-3 text-sm text-[#734c26]">
          <strong>Une seule candidature par personne et par offre.</strong>{" "}
          {duplicatePolicy === "REJECT_ALL"
            ? "Toute candidature multiple est éliminatoire : toutes les candidatures de la personne sont alors refusées."
            : "Une deuxième candidature avec la même adresse e-mail est refusée."}
        </p>
      )}
    </section>
  );
}
