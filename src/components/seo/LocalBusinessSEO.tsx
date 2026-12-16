import { unstable_cache } from "next/cache";
import { getLocationsContent } from "@/components/sections/locations/data/get-locations-content";
import JsonLdHead from "@/components/seo/JsonLdHead";
import {
    SITE_URL,
    PHYSICIAN_ID,
    WEBSITE_ID,
    PRIMARY_UNIT,
    PHYSICIAN_IDENTIFIERS,
    PHYSICIAN_KNOWS_ABOUT,
    getPrimaryPhoneE164,
    getPhysicianSameAs,
    buildPhysicianAffiliations,
} from "@/lib/physician-schema";

const getCachedLocationsForSEO = unstable_cache(
    async () => getLocationsContent(),
    ["seo-locations-units"],
    { revalidate: 300 }
);

function formatBrazilianPhoneE164(phone?: string, fallback?: string): string {
    const digits = (phone || "").replace(/[^0-9]/g, "");
    if (!digits) return fallback || PRIMARY_UNIT.telephone;
    return digits.startsWith("55") ? `+${digits}` : `+55${digits}`;
}

export async function LocalBusinessSEO() {
    const locations = await getCachedLocationsForSEO();
    const primaryPhone = getPrimaryPhoneE164();
    const affiliations = buildPhysicianAffiliations(locations.units);

    const sanityPrimaryUnit = locations.units.find(
        (u) => u.id === PRIMARY_UNIT.id || u.title.toLowerCase().includes("biocor")
    );
    const primaryUnitPhone = formatBrazilianPhoneE164(
        sanityPrimaryUnit?.phone,
        PRIMARY_UNIT.telephone
    );
    const primaryUnitMap = sanityPrimaryUnit?.mapUrl || PRIMARY_UNIT.mapUrl;
    const primaryUnitStreet = sanityPrimaryUnit?.address || PRIMARY_UNIT.streetAddress;

    const physicianJsonLd = {
        "@context": "https://schema.org",
        "@type": ["Physician", "MedicalOrganization"],
        "@id": PHYSICIAN_ID,
        "name": "Dr. Rômulo Oliveira",
        "alternateName": ["Dr. Romulo Oliveira", "Dr. Rômulo de Oliveira"],
        "jobTitle": "Especialista em Ortopedia e Cirurgia de Coluna",
        "image": `${SITE_URL}/images/image-profile.webp`,
        "description": "Médico Ortopedista Especialista em Cirurgia de Coluna Minimamente Invasiva com atendimento principal no Hospital Biocor (Nova Lima) e unidades em Belo Horizonte, Betim e Contagem.",
        "url": `${SITE_URL}/`,
        "telephone": primaryPhone,
        "medicalSpecialty": ["Orthopedic", "SpineSurgery"],
        "identifier": PHYSICIAN_IDENTIFIERS,
        "sameAs": getPhysicianSameAs(),
        "hasMap": primaryUnitMap,
        "priceRange": "$$$",
        "address": {
            "@type": "PostalAddress",
            "streetAddress": primaryUnitStreet,
            "addressLocality": PRIMARY_UNIT.addressLocality,
            "addressRegion": PRIMARY_UNIT.addressRegion,
            "postalCode": PRIMARY_UNIT.postalCode,
            "addressCountry": PRIMARY_UNIT.addressCountry,
        },
        "geo": {
            "@type": "GeoCoordinates",
            "latitude": PRIMARY_UNIT.latitude,
            "longitude": PRIMARY_UNIT.longitude,
        },
        "contactPoint": [
            {
                "@type": "ContactPoint",
                "telephone": primaryPhone,
                "contactType": "appointments",
                "areaServed": "BR",
                "availableLanguage": "Portuguese",
            },
            {
                "@type": "ContactPoint",
                "telephone": primaryUnitPhone,
                "contactType": "customer service",
                "areaServed": "BR",
                "availableLanguage": "Portuguese",
            },
        ],
        "areaServed": [
            { "@type": "City", "name": "Nova Lima" },
            { "@type": "City", "name": "Belo Horizonte" },
            { "@type": "City", "name": "Betim" },
            { "@type": "City", "name": "Contagem" },
        ],
        "alumniOf": [
            {
                "@type": "EducationalOrganization",
                "name": "UNEC - Centro Universitário de Caratinga",
            },
            {
                "@type": "Hospital",
                "name": "Hospital da Baleia (Fellowship em Cirurgia da Coluna)",
            },
        ],
        "memberOf": {
            "@type": "Organization",
            "name": "SBOT - Sociedade Brasileira de Ortopedia e Traumatologia",
        },
        "affiliation": affiliations,
        "knowsAbout": PHYSICIAN_KNOWS_ABOUT,
        "openingHoursSpecification": [
            {
                "@type": "OpeningHoursSpecification",
                "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
                "opens": "08:00",
                "closes": "18:00",
            },
        ],
        "hasOfferCatalog": {
            "@type": "OfferCatalog",
            "name": "Tratamentos de Coluna",
            "itemListElement": [
                { "@type": "Offer", "itemOffered": { "@type": "MedicalProcedure", "name": "Cirurgia Minimamente Invasiva de Coluna" } },
                { "@type": "Offer", "itemOffered": { "@type": "MedicalProcedure", "name": "Endoscopia de Coluna" } },
                { "@type": "Offer", "itemOffered": { "@type": "MedicalProcedure", "name": "Bloqueios e Infiltrações da Coluna" } },
                { "@type": "Offer", "itemOffered": { "@type": "MedicalProcedure", "name": "Rizotomia por Radiofrequência" } },
                { "@type": "Offer", "itemOffered": { "@type": "MedicalProcedure", "name": "Artroplastia Cervical" } },
                { "@type": "Offer", "itemOffered": { "@type": "MedicalProcedure", "name": "Artrodese da Coluna" } },
            ],
        },
        "location": affiliations,
    };

    const websiteJsonLd = {
        "@context": "https://schema.org",
        "@type": "WebSite",
        "@id": WEBSITE_ID,
        "name": "Dr. Rômulo Oliveira",
        "alternateName": ["Dr. Romulo Oliveira", "Dr. Rômulo de Oliveira", "Dr. Rômulo Coluna"],
        "url": `${SITE_URL}/`,
        "inLanguage": "pt-BR",
        "publisher": { "@id": PHYSICIAN_ID },
    };

    return (
        <>
            <JsonLdHead id="local-physician-jsonld" schema={physicianJsonLd} />
            <JsonLdHead id="local-website-jsonld" schema={websiteJsonLd} />
        </>
    );
}
