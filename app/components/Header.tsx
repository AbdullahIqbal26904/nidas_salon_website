"use client";

import { useState, useEffect } from "react";

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
        scrolled
          ? "bg-white/90 backdrop-blur-md shadow-sm py-3"
          : "bg-transparent py-6"
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 flex items-center justify-between">
        {/* Logo */}
        <a href="/" className="flex items-center gap-3 group">
          <img
            src="/logo.png"
            alt="Nida's Salon"
            className={`transition-all duration-500 ${
              scrolled ? "h-18" : "h-18"
            }`}
          />
          <div
            className={`transition-all duration-500 ${
              scrolled ? "text-stone-900" : "text-white"
            }`}
          >
            <span className="text-2xl font-light tracking-[0.3em] uppercase">
              Nida&apos;s
            </span>
            <span className="text-2xl font-semibold tracking-[0.15em] uppercase ml-2">
              Salon
            </span>
          </div>
        </a>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-10">
          {["Services", "About", "Gallery", "Contact"].map((item) => (
            <a
              key={item}
              href={`#${item.toLowerCase()}`}
              className={`relative text-sm tracking-[0.2em] uppercase transition-colors duration-300 after:content-[''] after:absolute after:bottom-[-4px] after:left-0 after:w-0 after:h-[1px] after:transition-all after:duration-300 hover:after:w-full ${
                scrolled
                  ? "text-stone-600 hover:text-stone-900 after:bg-stone-900"
                  : "text-white/80 hover:text-white after:bg-white"
              }`}
            >
              {item}
            </a>
          ))}
        </nav>

        {/* Book Now Button */}
        <a
          href="#contact"
          className={`hidden md:inline-block text-xs tracking-[0.2em] uppercase px-6 py-3 border transition-all duration-300 ${
            scrolled
              ? "border-stone-900 text-stone-900 hover:bg-stone-900 hover:text-white"
              : "border-white text-white hover:bg-white hover:text-stone-900"
          }`}
        >
          Book Now
        </a>

        {/* Mobile Menu Toggle */}
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className={`md:hidden flex flex-col gap-1.5 p-2 transition-colors ${
            scrolled ? "text-stone-900" : "text-white"
          }`}
          aria-label="Toggle menu"
        >
          <span
            className={`block w-6 h-[1.5px] transition-all duration-300 ${
              menuOpen ? "rotate-45 translate-y-[7px]" : ""
            } ${scrolled ? "bg-stone-900" : "bg-white"}`}
          />
          <span
            className={`block w-6 h-[1.5px] transition-all duration-300 ${
              menuOpen ? "opacity-0" : ""
            } ${scrolled ? "bg-stone-900" : "bg-white"}`}
          />
          <span
            className={`block w-6 h-[1.5px] transition-all duration-300 ${
              menuOpen ? "-rotate-45 -translate-y-[7px]" : ""
            } ${scrolled ? "bg-stone-900" : "bg-white"}`}
          />
        </button>
      </div>

      {/* Mobile Menu */}
      <div
        className={`md:hidden absolute top-full left-0 right-0 bg-white/95 backdrop-blur-md transition-all duration-500 overflow-hidden ${
          menuOpen ? "max-h-80 border-b border-stone-200" : "max-h-0"
        }`}
      >
        <nav className="flex flex-col items-center gap-6 py-8">
          {["Services", "About", "Gallery", "Contact"].map((item) => (
            <a
              key={item}
              href={`#${item.toLowerCase()}`}
              onClick={() => setMenuOpen(false)}
              className="text-sm tracking-[0.2em] uppercase text-stone-700 hover:text-stone-900 transition-colors"
            >
              {item}
            </a>
          ))}
          <a
            href="#contact"
            onClick={() => setMenuOpen(false)}
            className="text-xs tracking-[0.2em] uppercase px-6 py-3 border border-stone-900 text-stone-900 hover:bg-stone-900 hover:text-white transition-all"
          >
            Book Now
          </a>
        </nav>
      </div>
    </header>
  );
}
