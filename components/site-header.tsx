import SignOutButton from "@/app/recruiter/SignOutButton";
import HeaderShell from "@/components/header-shell";
import MobileMenu from "@/components/mobile-menu";
import { Button } from "@/components/ui/button";
import { auth } from "@/lib/auth";
import { getCompanyInitials } from "@/lib/brand";
import Link from "next/link";
type Props = {
  companyName: string;
  /** Optional back link shown left of the logo area */
  backHref?: string;
  backLabel?: string;
};

export default async function SiteHeader({ companyName, backHref, backLabel }: Props) {
  const session = await auth();
  const email = session?.user?.email;
  const role = (session?.user as { role?: string } | undefined)?.role;

  return (
    <HeaderShell>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">

        {/* Left: back link + logo + nav */}
        <div className="flex items-center gap-1 min-w-0">
          {backHref && (
            <Button asChild variant="ghost" size="sm" className="-ml-2 shrink-0 text-muted-foreground hover:text-foreground">
              <Link href={backHref}>← {backLabel ?? "Retour"}</Link>
            </Button>
          )}

          <Link
            href="/"
            className="flex items-center rounded-md gap-2 py-1 text-base font-bold text-[#205398] hover:text-primary transition-colors shrink-0 group-data-[overlay=true]:text-white group-data-[overlay=true]:hover:text-white/85"
          >
            <div aria-hidden="true" className="flex size-9 items-center justify-center rounded-xl bg-primary text-xs font-bold tracking-wide text-white group-data-[overlay=true]:bg-white/15 group-data-[overlay=true]:ring-1 group-data-[overlay=true]:ring-white/30">
              {getCompanyInitials(companyName)}
            </div>
            <span className="max-w-36 truncate tracking-tight sm:max-w-72 lg:max-w-none">{companyName}</span>
          </Link>

          {email && (
            <>
              <span className="mx-1.5 hidden sm:block" />
              <Link href="/recruiter">
                <Button size="sm" variant="outline" className="hidden sm:flex h-8 rounded-full border-[#cfdcec] bg-white px-3.5 text-xs font-semibold text-[#205398] shadow-none hover:bg-[#eef4fc] hover:text-[#205398] group-data-[overlay=true]:border-white/35 group-data-[overlay=true]:bg-white/10 group-data-[overlay=true]:text-white group-data-[overlay=true]:hover:bg-white/20">
                  Offres et candidatures
                </Button>
              </Link>
            </>
          )}
          {role === "ADMIN" && (
            <Link href="/admin">
              <Button size="sm" variant="outline" className="hidden sm:flex h-8 rounded-full border-[#cfdcec] bg-white px-3.5 text-xs font-semibold text-[#205398] shadow-none hover:bg-[#eef4fc] hover:text-[#205398] group-data-[overlay=true]:border-white/35 group-data-[overlay=true]:bg-white/10 group-data-[overlay=true]:text-white group-data-[overlay=true]:hover:bg-white/20">
                Administration
              </Button>
            </Link>
          )}
        </div>

        {/* Right */}
        {email ? (
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-muted-foreground hidden sm:block truncate max-w-48 bg-muted px-2.5 py-1 rounded-full">
              {email}
            </span>
            <span className="hidden sm:inline-flex">
              <SignOutButton className="text-muted-foreground hover:text-foreground group-data-[overlay=true]:text-white group-data-[overlay=true]:hover:bg-white/10 group-data-[overlay=true]:hover:text-white" />
            </span>
            <MobileMenu email={email} role={role} />
          </div>
        ) : (
          <nav className="flex items-center gap-1 shrink-0">
            <Button asChild size="sm" className="hidden sm:flex h-8 text-xs font-medium rounded-full px-4 group-data-[overlay=true]:bg-white group-data-[overlay=true]:text-[#0b2d5c] group-data-[overlay=true]:hover:bg-white/90">
              <Link href="/login">Espace recruteur</Link>
            </Button>
            <MobileMenu email={email} role={role} />
          </nav>
        )}

      </div>
    </HeaderShell>
  );
}
