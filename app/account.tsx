import { getSignInUrl, signOut } from "@workos-inc/authkit-nextjs";
export default function Account({ signed }: { signed: boolean }) {
  return (
    <form
      className="account"
      data-signin={signed ? undefined : "yes"}
      action={async () => {
        "use server";
        if (signed) await signOut();
        else {
          const { redirect } = await import("next/navigation");
          redirect(await getSignInUrl());
        }
      }}
    >
      <button>{signed ? "Sign out" : "Sign in"}</button>
    </form>
  );
}
