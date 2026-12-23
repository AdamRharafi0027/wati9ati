"use client";

import { useRouter } from "next/navigation";

export default function DirectoryError({ message }: { message: string }) {
  const router = useRouter();

  return (
    <div className="directory-error" role="alert">
      <p>{message}</p>
      <button className="button button-outline" onClick={() => router.refresh()} type="button">
        أعد المحاولة
      </button>
    </div>
  );
}
