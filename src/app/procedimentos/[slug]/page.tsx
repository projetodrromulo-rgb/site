import { getProceduresContent } from "@/components/sections/procedures/data/get-content";
import { notFound } from "next/navigation";
import { Metadata } from "next";
import { getFooterContent } from "@/components/sections/footer/data/get-content";
import ProcedurePageClient from "./ProcedurePageClient";
import JsonLdHead from "@/components/seo/JsonLdHead";
import {
    SITE_URL,
    PRIMARY_UNIT,
    buildPhysicianAuthorSchema,
    buildPublisherSchema,
} from "@/lib/physician-schema";

// ISR: cacheia a página do procedimento por 1 hora para melhorar TTFB e indexabilidade
export const revalidate = 3600;

function findProcedure(items: any[], slug: string) {
    const cleanSlug = slug.toLowerCase();
    return items.find((p) => {
        const itemSlug = p.slug ? p.slug.toLowerCase() : "";
        if (itemSlug === cleanSlug) return true;

        // Check canonical variations (with/without -de-coluna, -da-coluna, -de-)
        const normalize = (s: string) => s.replace(/-d[ao]-coluna$/, "").replace(/-d[eao]-/g, "-");
        return normalize(itemSlug) === normalize(cleanSlug);
    });
}

function resolveProcedureType(slug: string): string | undefined {
    const s = slug.toLowerCase();
    if (s.includes("infiltrac") || s.includes("bloqueio") || s.includes("rizotomia")) {
        return "https://schema.org/PercutaneousProcedure";
    }
    if (
        s.includes("cirurgia") ||
        s.includes("endoscopia") ||
        s.includes("artroplastia") ||
        s.includes("artrodese") ||
        s.includes("tumores")
    ) {
        return "https://schema.org/SurgicalProcedure";
    }
    return undefined;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await params;
    const { items } = await getProceduresContent();
    const procedure = findProcedure(items, slug);

    if (!procedure) return {};

    const pageTitle = procedure.metaTitle || `${procedure.title} | Dr. Rômulo Oliveira`;
    const pageDesc = procedure.metaDescription || procedure.description;
    const canonicalPath = `/procedimentos/${procedure.slug}`;
    const canonicalUrl = `${SITE_URL}${canonicalPath}`;
    const ogImage = procedure.imageUrl || `${SITE_URL}/images/og-profile.webp`;

    return {
        title: pageTitle,
        description: pageDesc,
        alternates: {
            canonical: canonicalPath,
        },
        openGraph: {
            type: "article",
            locale: "pt_BR",
            siteName: "Dr. Rômulo Oliveira",
            url: canonicalUrl,
            title: pageTitle,
            description: pageDesc,
            images: ogImage ? [{ url: ogImage, alt: procedure.title }] : [],
        },
        twitter: {
            card: "summary_large_image",
            title: pageTitle,
            description: pageDesc,
            images: ogImage ? [ogImage] : [],
        },
    };
}

export async function generateStaticParams() {
    const { items } = await getProceduresContent();
    return items.map((procedure) => ({
        slug: procedure.slug,
    }));
}

export default async function ProcedurePage({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const { items } = await getProceduresContent();
    const procedure = findProcedure(items, slug);

    if (!procedure) {
        notFound();
    }

    const footerContent = await getFooterContent();
    const procedureUrl = `${SITE_URL}/procedimentos/${procedure.slug}`;
    const procedureDescription = procedure.metaDescription || procedure.description;
    const procedureType = resolveProcedureType(procedure.slug);
    const physicianSchema = buildPhysicianAuthorSchema();

    const breadcrumbJsonLd = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {
                "@type": "ListItem",
                "position": 1,
                "name": "Home",
                "item": SITE_URL,
            },
            {
                "@type": "ListItem",
                "position": 2,
                "name": "Procedimentos",
                "item": `${SITE_URL}/#procedimentos`,
            },
            {
                "@type": "ListItem",
                "position": 3,
                "name": procedure.title,
                "item": procedureUrl,
            },
        ],
    };

    const medicalProcedureEntity = {
        "@type": "MedicalProcedure",
        "@id": `${procedureUrl}#procedure`,
        "name": procedure.title,
        "description": procedureDescription,
        "url": procedureUrl,
        ...(procedure.imageUrl ? { "image": procedure.imageUrl } : {}),
        ...(procedureType ? { "procedureType": procedureType } : {}),
        "bodyLocation": "Coluna vertebral",
        "performer": physicianSchema,
        "availableService": {
            "@type": "MedicalTherapy",
            "name": procedure.title,
            "provider": {
                "@type": "Hospital",
                "name": PRIMARY_UNIT.name,
                "url": PRIMARY_UNIT.websiteUrl,
            },
        },
    };

    const references = Array.isArray(procedure.references)
        ? procedure.references.map((r: string) => r?.trim()).filter(Boolean)
        : [];

    const medicalWebPageJsonLd = {
        "@context": "https://schema.org",
        "@type": "MedicalWebPage",
        "@id": `${procedureUrl}#webpage`,
        "url": procedureUrl,
        "name": procedure.metaTitle || `${procedure.title} | Dr. Rômulo Oliveira`,
        "headline": procedure.title,
        "description": procedureDescription,
        "mainEntityOfPage": procedureUrl,
        "mainEntity": medicalProcedureEntity,
        "about": {
            "@type": "MedicalProcedure",
            "name": procedure.title,
            ...(procedureType ? { "procedureType": procedureType } : {}),
        },
        ...(procedure.imageUrl ? { "image": [procedure.imageUrl] } : {}),
        "inLanguage": "pt-BR",
        "author": physicianSchema,
        "publisher": buildPublisherSchema(),
        ...(procedure.updatedAt ? { "dateModified": new Date(procedure.updatedAt).toISOString() } : {}),
        "audience": {
            "@type": "PeopleAudience",
            "suggestedMinAge": 18,
        },
        "speakable": {
            "@type": "SpeakableSpecification",
            "cssSelector": ["h1", "h2"],
        },
        ...(references.length > 0
            ? {
                "citation": references.map((name: string) => ({
                    "@type": "MedicalScholarlyArticle",
                    "name": name,
                })),
            }
            : {}),
    };

    const displayFaqs = procedure.faq || [];
    const faqJsonLd = displayFaqs.length > 0 ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        "mainEntity": displayFaqs.map((faq: any) => ({
            "@type": "Question",
            "name": faq.question,
            "acceptedAnswer": {
                "@type": "Answer",
                "text": faq.answer
            }
        }))
    } : null;

    return (
        <>
            <JsonLdHead id="procedure-breadcrumb-jsonld" schema={breadcrumbJsonLd} />
            <JsonLdHead id="procedure-medicalwebpage-jsonld" schema={medicalWebPageJsonLd} />
            {faqJsonLd && <JsonLdHead id="procedure-faq-jsonld" schema={faqJsonLd} />}
            <ProcedurePageClient procedure={procedure} footerContent={footerContent} />
        </>
    );
}
