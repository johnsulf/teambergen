import { requireShopPage, shopMetadata } from "@/lib/shop/access";
import { LegalPage, type LegalSection } from "@/components/shop/legal-page";

const sections: LegalSection[] = [
  { id: "ansvarlig", title: "Hvem som er ansvarlig" },
  { id: "opplysninger", title: "Hvilke opplysninger vi lagrer" },
  { id: "formal", title: "Hva vi bruker dem til" },
  { id: "deling", title: "Hvem vi deler dem med" },
  { id: "lagringstid", title: "Hvor lenge vi lagrer dem" },
  { id: "rettigheter", title: "Rettighetene dine" },
];

export function generateMetadata() {
  return shopMetadata(() => ({
    title: "Personvern",
    alternates: { canonical: "/butikk/personvern" },
  }));
}

export default async function PrivacyPage() {
  await requireShopPage();
  return <LegalPage title="Personvern" contentPrefix="personvern" sections={sections} />;
}
