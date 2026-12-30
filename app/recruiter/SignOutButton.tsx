"use client";

import { Button } from "@/components/ui/button";
import { SignOutIcon } from "@phosphor-icons/react";
import { signOut } from "next-auth/react";
import { cn } from "@/lib/utils";

export default function SignOutButton({ className }: { className?: string }) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className={cn(className)}
      onClick={() => signOut({ callbackUrl: "/" })}
    >
      <SignOutIcon data-icon="inline-start" />
      Se déconnecter
    </Button>
  );
}
