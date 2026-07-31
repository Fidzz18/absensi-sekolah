"use client";

import { useRouter } from "next/navigation";
import { logout } from "@/lib/auth";

export default function TopNav({ backHref, backLabel = "Dashboard", rightLabel }) {
  const router = useRouter();

  return (
    <div className="top-nav">
      {backHref ? (
        <a
          href={backHref}
          onClick={(e) => {
            e.preventDefault();
            router.push(backHref);
          }}
        >
          &larr; {backLabel}
        </a>
      ) : (
        <span>{rightLabel}</span>
      )}
      <a
        href="#"
        onClick={(e) => {
          e.preventDefault();
          logout(router);
        }}
      >
        Keluar
      </a>
    </div>
  );
}
