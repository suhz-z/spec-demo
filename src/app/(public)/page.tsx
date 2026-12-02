import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { Button } from "@/components/ui/button";

import { FlowFooter } from "@/components/site-footer";
import { FlowHeader } from "@/components/flow/flow-chrome";

import "@/components/flow/flow.css";
import "@/components/wireframe/wireframe.css";

export const metadata: Metadata = {
  title: "Spectra Gardens — Moolaparambu plots",
  description:
    "Six plots of 16.10 cent each at Moolaparambu, Kerala, served by a 7.00 cent internal road.",
};

export default function HomePage() {
  return (
    <div id="wireframe-app" className="flow-root">
      <div className="flow-page landing-page">
        <div className="flow-width">
          <FlowHeader />

          <main className="landing-grid" id="main-content">
            <div className="landing-copy">
              <h1>
                Find a place <br />
                to feel <em>at home.</em>
              </h1>
              <Button asChild className="sg-cta primary landing-cta">
                <Link href="/plots">
                  <span>Get started</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </Button>
            </div>

            <div className="landing-art">
              <figure className="landing-plan-frame">
                <Image
                  className="landing-plan-image"
                  src="/moolaparambu-site-plan-preview.png?v=cropped-1"
                  alt="Moolaparambu site plan showing six 16.10 cent plots and the internal road"
                  width={1110}
                  height={1100}
                  priority
                  unoptimized
                />
              </figure>
            </div>
          </main>

          <FlowFooter />
        </div>
      </div>
    </div>
  );
}
