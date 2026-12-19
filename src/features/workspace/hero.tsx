import { Orbit } from "./orbit";

export function Hero({
  children,
  description = "Create a private space to reflect on the year, on your own or for your team.",
}: {
  children: React.ReactNode;
  description?: string;
}) {
  return (
    <div className="hero">
      <div className="hero-copy relative z-10">
        <div className="eyebrow">Year in review</div>
        <h1 className="headline">
          Your year.
          <br />
          <span>Understood.</span>
        </h1>
        <p className="mb-7 max-w-md text-lg">{description}</p>
        {children}
      </div>
      <Orbit />
    </div>
  );
}
