import { getCompanyName } from "@/lib/brand";
import { formatBeninDate } from "@/lib/candidate-dossier";
import { jobExcerpt } from "@/lib/job-excerpt";
import { prisma } from "@/lib/prisma";
import {
  ArrowRightIcon,
  BriefcaseIcon,
  CalendarBlankIcon,
  CalendarCheckIcon,
  ChatCircleTextIcon,
  EnvelopeSimpleIcon,
  HandshakeIcon,
  MapPinIcon,
  SealCheckIcon,
  SparkleIcon,
  UsersThreeIcon,
} from "@phosphor-icons/react/dist/ssr";
import { existsSync } from "fs";
import Image from "next/image";
import Link from "next/link";
import path from "path";
import JobSearchInput from "./JobSearchInput";

export const dynamic = "force-dynamic";

/** Drop a photo of the shop or the team at public/home-hero.jpg to show it in the banner. */
const HERO_PHOTO = "/home-hero.jpg";

const REASONS = [
  { icon: HandshakeIcon, title: "Le client au cœur du métier", text: "Accueil, courtoisie et écoute : chaque membre de l’équipe est le visage de l’entreprise." },
  { icon: UsersThreeIcon, title: "Une équipe soudée", text: "Esprit d’équipe, rigueur et respect de chacun guident le travail au quotidien." },
  { icon: SealCheckIcon, title: "Un recrutement transparent", text: "Les critères sont annoncés sur chaque offre et vous suivez votre dossier en ligne." },
];

const STEPS = [
  { icon: BriefcaseIcon, title: "Postulez en ligne", text: "Choisissez une offre, répondez à ses questions et joignez votre CV." },
  { icon: ChatCircleTextIcon, title: "Réponse motivée", text: "Vos réponses sont comparées aux critères annoncés ; un refus vous est toujours expliqué." },
  { icon: CalendarCheckIcon, title: "Entretien", text: "Les candidats présélectionnés reçoivent une convocation avec la date et le lieu." },
];

export default async function Home({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const companyName = await getCompanyName();
  const contactEmail = process.env.SUPPORT_EMAIL || process.env.PRIVACY_CONTACT_EMAIL || "";
  const hasPhoto = existsSync(path.join(process.cwd(), "public", HERO_PHOTO));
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
  const count = listings.length;

  return (
    <main className="min-h-[80vh] bg-white">
      {/* Full-width banner: photo darkened on the left, text in white. */}
      <section className="relative isolate -mt-16 overflow-hidden bg-[#0b2d5c] pt-16 text-white">
        {hasPhoto ? (
          <Image src={HERO_PHOTO} alt="" fill priority sizes="100vw" className="-z-20 object-cover object-[center_22%]" />
        ) : (
          <div aria-hidden className="absolute inset-0 -z-20 bg-[radial-gradient(circle_at_80%_20%,#2f74c9_0%,transparent_45%),radial-gradient(circle_at_70%_90%,#1d5aa8_0%,transparent_40%)]" />
        )}
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0b2d5c] via-[#0b2d5c]/85 to-[#0b2d5c]/20" />
        <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-32 bg-gradient-to-b from-[#0b2d5c]/70 to-transparent" />
        <div className="mx-auto flex min-h-[460px] max-w-6xl flex-col justify-center px-5 py-16 sm:min-h-[540px] sm:px-8">
          <p className="text-sm font-semibold text-[#ffc276]">Recrutement · {companyName}</p>
          <h1 className="mt-4 max-w-2xl text-4xl font-bold leading-[1.1] tracking-tight sm:text-6xl">
            Construisez votre carrière avec nous
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
            Découvrez nos postes ouverts et postulez en ligne en quelques minutes. Vous suivez votre candidature et recevez nos réponses par e-mail.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="#offres" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-[#f39a35] px-7 text-sm font-bold text-[#0b2d5c] transition-colors hover:bg-[#ffad49] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              Voir les offres <ArrowRightIcon className="size-4" />
            </Link>
            <Link href="#fonctionnement" className="inline-flex min-h-12 items-center justify-center rounded-md border border-white/40 px-7 text-sm font-semibold text-white transition-colors hover:bg-white/10">
              Comment postuler
            </Link>
          </div>
        </div>
      </section>

      {/* Dark band with key facts. */}
      <section className="bg-[#0b2d5c] text-white">
        <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-px border-t border-white/10 bg-white/10 sm:grid-cols-4">
          {[
            [String(count), count === 1 ? "offre ouverte" : "offres ouvertes"],
            ["En ligne", "candidature en quelques minutes"],
            ["Gratuit", "aucun frais de candidature"],
            ["Suivi", "votre dossier consultable à tout moment"],
          ].map(([value, label]) => (
            <div key={label} className="bg-[#0b2d5c] px-5 py-6 sm:px-8">
              <dt className="sr-only">{label}</dt>
              <dd className="text-2xl font-bold text-[#ffc276]">{value}</dd>
              <dd className="mt-1 text-sm text-white/75">{label}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Offers as wide rows. */}
      <section id="offres" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-14 sm:px-8 sm:py-20">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-primary">Nos offres</p>
            <h2 className="mt-1 text-3xl font-bold tracking-tight text-[#0b2d5c] sm:text-4xl">Les postes à pourvoir</h2>
          </div>
          <div className="w-full sm:w-80"><JobSearchInput defaultValue={search} /></div>
        </div>

        {count === 0 ? (
          <div className="rounded-lg border border-dashed border-[#d8e0e8] px-6 py-14 text-center">
            <BriefcaseIcon className="mx-auto size-10 text-primary/50" />
            <p className="mt-3 font-semibold">{search ? "Aucune offre ne correspond à votre recherche" : "Aucune offre ouverte pour le moment"}</p>
            <p className="mt-1 text-sm text-muted-foreground">{search ? "Essayez un autre mot-clé." : "Revenez bientôt pour découvrir les nouveaux postes."}</p>
          </div>
        ) : (
          <ul className="divide-y divide-[#d8e0e8] border-y border-[#d8e0e8]">
            {listings.map((listing) => {
              const location = place(listing.location);
              return (
                <li key={listing.id}>
                  <Link href={`/jobs/${listing.slug}`} className="group grid gap-3 py-6 transition-colors hover:bg-[#f4f8fd] sm:grid-cols-[1fr_auto] sm:items-center sm:gap-8 sm:px-4">
                    <div className="min-w-0">
                      <h3 className="text-xl font-bold text-[#0b2d5c] group-hover:text-primary">{listing.title}</h3>
                      <p className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
                        {location && <span className="flex items-center gap-1.5"><MapPinIcon className="size-4" />{location}</span>}
                        <span className="flex items-center gap-1.5">
                          <CalendarBlankIcon className="size-4" />
                          {listing.applicationDeadline ? `Jusqu’au ${formatBeninDate(listing.applicationDeadline)}` : "Sans date limite"}
                        </span>
                      </p>
                      <p className="mt-2 line-clamp-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">{jobExcerpt(listing.description, 200)}</p>
                    </div>
                    <span className="inline-flex min-h-11 items-center gap-2 self-start rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors group-hover:bg-[#1f57a0] sm:self-center">
                      Postuler <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* How to apply: three steps on a light blue band. */}
      <section id="fonctionnement" className="scroll-mt-20 bg-[#eef4fc]">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
          <p className="text-sm font-semibold text-primary">Comment postuler</p>
          <h2 className="mt-1 text-3xl font-bold tracking-tight text-[#0b2d5c] sm:text-4xl">Un parcours simple et clair</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, text }, index) => (
              <li key={title} className="rounded-lg bg-white p-6 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="flex size-12 items-center justify-center rounded-md bg-[#0b2d5c] text-[#ffc276]"><Icon className="size-6" weight="duotone" /></span>
                  <span className="text-4xl font-bold text-[#0b2d5c]/10">0{index + 1}</span>
                </div>
                <p className="mt-5 text-lg font-bold text-[#0b2d5c]">{title}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Why join: heading and key point on the left, strengths on the right. */}
      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-2 lg:gap-16">
        <div>
          <p className="text-sm font-semibold text-primary">Pourquoi nous rejoindre</p>
          <h2 className="mt-1 text-3xl font-bold leading-tight tracking-tight text-[#0b2d5c] sm:text-4xl">Une équipe engagée au service de ses clients</h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Au {companyName}, chaque poste compte : l’accueil, le conseil et le service font la réputation de l’entreprise. Nous recherchons des personnes rigoureuses, souriantes et prêtes à s’investir.
          </p>
          <p className="mt-6 border-l-4 border-[#f39a35] bg-[#fff6ea] p-4 text-sm leading-relaxed text-[#0b2d5c]">
            <strong>Bon à savoir :</strong> les critères de chaque offre sont annoncés avant que vous postuliez, et une seule candidature par offre suffit.
          </p>
        </div>
        <ul className="divide-y divide-[#d8e0e8]">
          {REASONS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4 py-5 first:pt-0 last:pb-0">
              <SparkleIcon className="mt-1 size-5 shrink-0 text-primary" weight="fill" />
              <span>
                <span className="flex items-center gap-2 font-semibold text-[#0b2d5c]"><Icon className="size-4 text-muted-foreground" />{title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {contactEmail && (
        <section className="bg-[#0b2d5c] text-white">
          <div className="mx-auto flex max-w-6xl flex-col gap-4 px-5 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-8">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Une question sur un poste ?</h2>
              <p className="mt-1 text-sm text-white/75">Pour suivre une candidature déjà envoyée, utilisez le lien privé reçu par e-mail.</p>
            </div>
            <a href={`mailto:${contactEmail}`} className="inline-flex min-h-12 items-center gap-2 self-start rounded-md bg-[#f39a35] px-6 text-sm font-bold text-[#0b2d5c] hover:bg-[#ffad49] sm:self-auto">
              <EnvelopeSimpleIcon className="size-4" /> {contactEmail}
            </a>
          </div>
        </section>
      )}
    </main>
  );
}
