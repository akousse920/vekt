import { RECRUITMENT_STEPS } from "@/components/recruitment-steps";
import { getCompanyName } from "@/lib/brand";
import { formatBeninDate } from "@/lib/candidate-dossier";
import { jobExcerpt } from "@/lib/job-excerpt";
import { prisma } from "@/lib/prisma";
import {
  ArrowRightIcon,
  BriefcaseIcon,
  CalendarBlankIcon,
  EnvelopeSimpleIcon,
  HandshakeIcon,
  MapPinIcon,
  SealCheckIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import JobSearchInput from "./JobSearchInput";

export const dynamic = "force-dynamic";

const REASONS = [
  { icon: HandshakeIcon, title: "Le client au cœur du métier", text: "Accueil, courtoisie et écoute : chaque membre de l’équipe est le visage de l’entreprise." },
  { icon: UsersThreeIcon, title: "Une équipe soudée", text: "Esprit d’équipe, rigueur et respect de chacun guident le travail au quotidien." },
  { icon: SealCheckIcon, title: "Un recrutement transparent", text: "Les critères sont annoncés sur chaque offre, vous suivez votre dossier en ligne et chaque refus est motivé." },
];

export default async function Home({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const companyName = await getCompanyName();
  const contactEmail = process.env.SUPPORT_EMAIL || process.env.PRIVACY_CONTACT_EMAIL || "";
  const search = ((await searchParams).q ?? "").trim();
  const listings = await prisma.job.findMany({
    where: {
      isActive: true,
      AND: [{ OR: [{ applicationDeadline: null }, { applicationDeadline: { gte: new Date() } }] }],
      ...(search ? { OR: [{ title: { contains: search, mode: "insensitive" as const } }, { location: { contains: search, mode: "insensitive" as const } }] } : {}),
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, slug: true, title: true, description: true, location: true, applicationDeadline: true },
  });
  // The location is often filled with the company name, which says nothing to a candidate.
  const place = (location: string | null) =>
    location && location.trim().toLowerCase() !== companyName.trim().toLowerCase() ? location : null;

  return (
    <main className="min-h-[80vh] bg-[#f7f8fa]">
      <section className="brand-hero text-white">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
          <p className="text-sm font-semibold uppercase tracking-wider text-[#ffd196]">Recrutement</p>
          <h1 className="mt-3 max-w-3xl text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
            Rejoignez le {companyName}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-white/85 sm:text-lg">
            Consultez nos postes ouverts et postulez en ligne en quelques minutes. Vous suivez votre candidature grâce à un lien privé et recevez nos réponses par e-mail.
          </p>
          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center">
            <Link href="#offres" className="brand-cta inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-6 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              Voir les offres <ArrowRightIcon className="size-4" />
            </Link>
            <span className="text-sm text-white/85">
              {listings.length === 0 ? "Aucune offre ouverte pour le moment" : `${listings.length} ${listings.length === 1 ? "offre ouverte" : "offres ouvertes"}`}
            </span>
          </div>
        </div>
      </section>

      <section id="offres" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-12 sm:px-8 sm:py-14">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <h2 className="text-2xl font-bold tracking-tight">Nos offres d’emploi</h2>
          <div className="w-full sm:w-80"><JobSearchInput defaultValue={search} /></div>
        </div>

        {listings.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#d8e0e8] bg-white px-6 py-14 text-center">
            <BriefcaseIcon className="mx-auto size-10 text-primary/50" />
            <p className="mt-3 font-semibold">{search ? "Aucune offre ne correspond à votre recherche" : "Aucune offre ouverte pour le moment"}</p>
            <p className="mt-1 text-sm text-muted-foreground">{search ? "Essayez un autre mot-clé." : "Revenez bientôt pour découvrir les nouveaux postes."}</p>
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {listings.map((listing) => {
              const location = place(listing.location);
              return (
                <li key={listing.id} className="flex flex-col rounded-2xl border border-[#d8e0e8] border-t-4 border-t-primary bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
                  <h3 className="text-lg font-bold">
                    <Link href={`/jobs/${listing.slug}`} className="hover:text-primary hover:underline">{listing.title}</Link>
                  </h3>
                  <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    {location && <span className="flex items-center gap-1.5"><MapPinIcon className="size-4" />{location}</span>}
                    <span className="flex items-center gap-1.5">
                      <CalendarBlankIcon className="size-4" />
                      {listing.applicationDeadline ? `Jusqu’au ${formatBeninDate(listing.applicationDeadline)}` : "Sans date limite"}
                    </span>
                  </p>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">{jobExcerpt(listing.description, 180)}</p>
                  <Link href={`/jobs/${listing.slug}`} className="brand-cta mt-5 inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-xl px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8922c]">
                    Voir l’offre et postuler <ArrowRightIcon className="size-4" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="bg-[#e8f0fa]">
        <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-14">
          <h2 className="text-2xl font-bold tracking-tight text-[#17375f]">Déroulement du recrutement</h2>
          <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
            {RECRUITMENT_STEPS.map(([title, text], index) => (
              <li key={title}>
                <span className="flex size-9 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{index + 1}</span>
                <p className="mt-3 font-semibold text-[#17375f]">{title}</p>
                <p className="mt-1 text-sm leading-relaxed text-[#3d5a7f]">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-14">
        <h2 className="text-2xl font-bold tracking-tight">Pourquoi nous rejoindre</h2>
        <ul className="mt-8 grid gap-6 md:grid-cols-3">
          {REASONS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="rounded-2xl border border-[#d8e0e8] bg-white p-6 shadow-sm">
              <span className="flex size-12 items-center justify-center rounded-xl bg-[#fff1df] text-[#d97a12]"><Icon className="size-6" weight="duotone" /></span>
              <p className="mt-4 font-semibold">{title}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      {contactEmail && (
        <section className="bg-[#17375f] text-white">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <div>
              <h2 className="text-xl font-bold tracking-tight">Une question sur un poste ?</h2>
              <p className="mt-1 text-sm text-white/75">Pour suivre une candidature déjà envoyée, utilisez le lien privé reçu par e-mail.</p>
            </div>
            <a href={`mailto:${contactEmail}`} className="inline-flex min-h-11 items-center gap-2 self-start rounded-xl bg-white px-5 text-sm font-semibold text-[#17375f] hover:bg-[#ffd196] sm:self-auto">
              <EnvelopeSimpleIcon className="size-4" /> {contactEmail}
            </a>
          </div>
        </section>
      )}
    </main>
  );
}
