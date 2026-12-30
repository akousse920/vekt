import { getCompanyName } from "@/lib/brand";
import { formatBeninDate } from "@/lib/candidate-dossier";
import { jobExcerpt } from "@/lib/job-excerpt";
import { prisma } from "@/lib/prisma";
import {
  ArrowRightIcon,
  BriefcaseIcon,
  CalendarBlankIcon,
  CalendarCheckIcon,
  CheckCircleIcon,
  EnvelopeSimpleIcon,
  FileTextIcon,
  HandshakeIcon,
  MapPinIcon,
  SealCheckIcon,
  SparkleIcon,
  UsersThreeIcon,
  XCircleIcon,
} from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import JobSearchInput from "./JobSearchInput";

export const dynamic = "force-dynamic";

const REASONS = [
  { icon: HandshakeIcon, title: "Le client au cœur du métier", text: "Accueil, courtoisie et écoute : chaque membre de l’équipe est le visage de l’entreprise." },
  { icon: UsersThreeIcon, title: "Une équipe soudée", text: "Esprit d’équipe, rigueur et respect de chacun guident le travail au quotidien." },
  { icon: SealCheckIcon, title: "Un recrutement transparent", text: "Les critères sont annoncés sur chaque offre et vous suivez votre dossier en ligne." },
];

/** Small floating chips around the hero title: real features of the process. */
function HeroChip({ icon: Icon, label, className }: { icon: typeof CheckCircleIcon; label: string; className: string }) {
  return (
    <span className={`absolute hidden items-center gap-2 rounded-full border border-white bg-white/90 px-3.5 py-2 text-xs font-semibold text-[#17375f] shadow-lg shadow-[#2867b8]/10 backdrop-blur lg:inline-flex ${className}`}>
      <Icon className="size-4 text-primary" weight="fill" /> {label}
    </span>
  );
}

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
  const count = listings.length;

  return (
    <main className="min-h-[80vh] bg-[#f7f8fa]">
      {/* Hero: centred title on a soft blue gradient with a dotted pattern. */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#dce9fb] via-[#eef4fc] to-[#f7f8fa]">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(#2867b8_1px,transparent_1px)] [background-size:22px_22px] opacity-[0.12] [mask-image:radial-gradient(ellipse_at_center,black_35%,transparent_75%)]" />
        <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-14 text-center sm:px-8 sm:pb-24 sm:pt-20">
          <HeroChip icon={EnvelopeSimpleIcon} label="Réponse par e-mail" className="left-6 top-24 -rotate-3" />
          <HeroChip icon={CheckCircleIcon} label="Critères annoncés" className="right-8 top-20 rotate-2" />
          <HeroChip icon={CalendarCheckIcon} label="Entretien planifié" className="bottom-20 left-16 rotate-2" />
          <HeroChip icon={FileTextIcon} label="Dossier suivi en ligne" className="bottom-24 right-14 -rotate-2" />

          <p className="inline-flex items-center gap-2 rounded-full border border-[#c9daf2] bg-white px-1.5 py-1.5 pr-4 text-xs font-semibold text-[#17375f] shadow-sm">
            <span className="rounded-full bg-primary px-2.5 py-1 text-[11px] uppercase tracking-wide text-primary-foreground">Recrutement ouvert</span>
            {count === 0 ? "Aucune offre pour le moment" : `${count} ${count === 1 ? "offre disponible" : "offres disponibles"}`}
          </p>
          <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-bold leading-[1.1] tracking-tight text-[#17375f] sm:text-6xl">
            Rejoignez le {companyName}
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[#3d5a7f] sm:text-lg">
            Consultez nos postes ouverts et postulez en ligne en quelques minutes. Vous suivez votre candidature grâce à un lien privé et recevez nos réponses par e-mail.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="#offres" className="brand-cta inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-7 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8922c] sm:w-auto">
              <BriefcaseIcon className="size-4" /> Voir les offres
            </Link>
            <Link href="#fonctionnement" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[#17375f]/25 bg-white px-7 text-sm font-semibold text-[#17375f] transition-colors hover:border-[#17375f] sm:w-auto">
              Comment ça marche <ArrowRightIcon className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      <section id="offres" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-12 sm:px-8 sm:py-14">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Carrières</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#17375f] sm:text-3xl">Nos offres d’emploi</h2>
          </div>
          <div className="w-full sm:w-80"><JobSearchInput defaultValue={search} /></div>
        </div>

        {count === 0 ? (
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
                <li key={listing.id} className="group flex flex-col rounded-2xl border border-[#d8e0e8] bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
                  <div className="flex items-start gap-4">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#e8f0fa] text-primary"><BriefcaseIcon className="size-5" weight="duotone" /></span>
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold text-[#17375f]">
                        <Link href={`/jobs/${listing.slug}`} className="hover:text-primary">{listing.title}</Link>
                      </h3>
                      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                        {location && <span className="flex items-center gap-1.5"><MapPinIcon className="size-4" />{location}</span>}
                        <span className="flex items-center gap-1.5">
                          <CalendarBlankIcon className="size-4" />
                          {listing.applicationDeadline ? `Jusqu’au ${formatBeninDate(listing.applicationDeadline)}` : "Sans date limite"}
                        </span>
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 flex-1 text-sm leading-relaxed text-muted-foreground">{jobExcerpt(listing.description, 180)}</p>
                  <Link href={`/jobs/${listing.slug}`} className="brand-cta mt-5 inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-full px-5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8922c]">
                    Voir l’offre et postuler <ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* How it works: three pastel cards, each with a small preview of the real process. */}
      <section id="fonctionnement" className="scroll-mt-20 bg-white">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
          <div className="text-center">
            <p className="inline-flex items-center gap-1.5 rounded-full bg-[#e8f0fa] px-3 py-1 text-xs font-bold uppercase tracking-wide text-primary"><SparkleIcon className="size-3.5" weight="fill" /> Votre candidature</p>
            <h2 className="mt-3 text-2xl font-bold tracking-tight text-[#17375f] sm:text-4xl">Comment ça marche</h2>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            <article className="flex flex-col rounded-3xl bg-[#fff1df] p-6">
              <h3 className="font-bold text-[#17375f]">1. Postulez en ligne</h3>
              <p className="mt-1 text-sm text-[#5c4a33]">Remplissez le formulaire de l’offre et joignez votre CV. Vous recevez aussitôt un e-mail de confirmation.</p>
              <div aria-hidden className="mt-6 space-y-2.5 rounded-2xl bg-white p-4 shadow-sm">
                <div className="h-2.5 w-1/3 rounded-full bg-[#f3d4ad]" />
                <div className="h-8 rounded-lg border border-[#eadfce]" />
                <div className="h-2.5 w-1/2 rounded-full bg-[#f3d4ad]" />
                <div className="h-8 rounded-lg border border-[#eadfce]" />
                <div className="flex h-8 items-center justify-center rounded-full bg-[#f39a35] text-[11px] font-bold text-[#17375f]">Envoyer ma candidature</div>
              </div>
            </article>
            <article className="flex flex-col rounded-3xl bg-[#e3eefc] p-6">
              <h3 className="font-bold text-[#17375f]">2. Vérification des critères</h3>
              <p className="mt-1 text-sm text-[#3d5a7f]">Vos réponses sont comparées aux critères annoncés. Si l’une ne correspond pas, le refus vous est expliqué.</p>
              <div aria-hidden className="mt-6 space-y-2 rounded-2xl bg-white p-4 text-xs shadow-sm">
                <p className="mb-1 font-semibold text-[#17375f]">Critères de l’offre</p>
                <p className="flex items-center gap-2 text-[#3d5a7f]"><CheckCircleIcon className="size-4 text-green-600" weight="fill" /> Niveau d’études</p>
                <p className="flex items-center gap-2 text-[#3d5a7f]"><CheckCircleIcon className="size-4 text-green-600" weight="fill" /> Années d’expérience</p>
                <p className="flex items-center gap-2 text-[#3d5a7f]"><CheckCircleIcon className="size-4 text-green-600" weight="fill" /> Expérience dans le secteur</p>
                <p className="flex items-center gap-2 text-[#3d5a7f]/60"><XCircleIcon className="size-4 text-[#c0cad6]" weight="fill" /> Motif indiqué en cas de refus</p>
              </div>
            </article>
            <article className="flex flex-col rounded-3xl bg-[#dff3e8] p-6">
              <h3 className="font-bold text-[#17375f]">3. Entretien et réponse</h3>
              <p className="mt-1 text-sm text-[#355a46]">Les candidats présélectionnés reçoivent une convocation avec la date et le lieu, puis notre décision par e-mail.</p>
              <div aria-hidden className="mt-6 rounded-2xl bg-white p-4 text-xs shadow-sm">
                <p className="font-semibold text-[#17375f]">Convocation à un entretien</p>
                <div className="mt-3 flex items-center gap-3">
                  <span className="flex size-12 flex-col items-center justify-center rounded-xl bg-primary text-primary-foreground">
                    <span className="text-[10px] uppercase leading-none">janv.</span>
                    <span className="text-lg font-bold leading-none">12</span>
                  </span>
                  <span className="text-[#3d5a7f]"><span className="block font-semibold text-[#17375f]">10 h 00</span>Lieu indiqué dans l’e-mail</span>
                </div>
                <div className="mt-3 flex items-center gap-2 rounded-lg bg-[#dff3e8] px-3 py-2 font-semibold text-[#2c6b47]"><EnvelopeSimpleIcon className="size-4" /> Réponse finale par e-mail</div>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* Why join: heading and key point on the left, list of strengths on the right. */}
      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-2 lg:gap-16">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Pourquoi nous rejoindre</p>
          <h2 className="mt-2 text-2xl font-bold leading-tight tracking-tight text-[#17375f] sm:text-4xl">Une équipe engagée au service de ses clients</h2>
          <p className="mt-4 leading-relaxed text-muted-foreground">
            Au {companyName}, chaque poste compte : l’accueil, le conseil et le service font la réputation de l’entreprise. Nous recherchons des personnes rigoureuses, souriantes et prêtes à s’investir.
          </p>
          <p className="mt-6 rounded-2xl border border-[#c9daf2] bg-[#e8f0fa] p-4 text-sm leading-relaxed text-[#17375f]">
            <strong className="text-primary">Bon à savoir :</strong> les critères de chaque offre sont annoncés avant que vous postuliez, et une seule candidature par offre suffit.
          </p>
        </div>
        <ul className="divide-y divide-[#d8e0e8]">
          {REASONS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4 py-5 first:pt-0 last:pb-0">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#fff1df] text-[#d97a12]"><Icon className="size-5" weight="duotone" /></span>
              <span>
                <span className="block font-semibold text-[#17375f]">{title}</span>
                <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{text}</span>
              </span>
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
            <a href={`mailto:${contactEmail}`} className="inline-flex min-h-11 items-center gap-2 self-start rounded-full bg-white px-5 text-sm font-semibold text-[#17375f] hover:bg-[#ffd196] sm:self-auto">
              <EnvelopeSimpleIcon className="size-4" /> {contactEmail}
            </a>
          </div>
        </section>
      )}
    </main>
  );
}
