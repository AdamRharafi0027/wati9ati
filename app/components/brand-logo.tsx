import Image from "next/image";

export default function BrandLogo({ eager = false }: { eager?: boolean }) {
  return (
    <span aria-hidden="true" className="brand-mark">
      <Image
        alt=""
        className="brand-logo-image"
        height={128}
        loading={eager ? "eager" : "lazy"}
        sizes="110px"
        src="/logo.jpeg"
        width={128}
      />
    </span>
  );
}
