import Header from "./components/Header";
import HeroScrollAnimation from "./components/HeroScrollAnimation";

export default function Home() {
  return (
    <>
      <Header />
      <HeroScrollAnimation />
      {/* Placeholder section so user can see scroll works */}
      <section className="min-h-screen bg-stone-50 flex items-center justify-center px-6">
        <div className="text-center max-w-2xl">
          <h2 className="text-3xl md:text-5xl font-light text-stone-900 tracking-wide mb-6">
            Our Services
          </h2>
          <p className="text-stone-500 font-light leading-relaxed">
            More content coming soon.
          </p>
        </div>
      </section>
    </>
  );
}
