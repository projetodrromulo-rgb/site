import { env } from "@/env";
import { LocationUnit } from "@/components/sections/locations/types";

export const SITE_URL = "https://www.drromulocoluna.com.br";
export const PHYSICIAN_ID = `${SITE_URL}/#physician`;
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

export const PRIMARY_UNIT = {
    id: "hospital-biocor",
    name: "Hospital Biocor - Rede D'Or",
    streetAddress: "Alameda Oscar Niemeyer, 217 - Vila da Serra",
    addressLocality: "Nova Lima",
    addressRegion: "MG",
    postalCode: "34006-056",
    addressCountry: "BR",
    latitude: -19.9814672,
    longitude: -43.9447964,
    telephone: "+553132895000",
    websiteUrl: "https://www.biocor.com.br",
    mapUrl: "https://www.google.com/maps/place/Biocor+Rede+D'Or:+Pronto+Atendimento,+Emerg%C3%AAncia,+Pronto+Socorro/@-19.9814621,-43.9496673,17z/data=!3m1!4b1!4m6!3m5!1s0xa697ffa847f729:0xf2f6fd5e5f10c2a4!8m2!3d-19.9814672!4d-43.9447964!16s%2Fg%2F1v16rjtm",
} as const;

export const PHYSICIAN_IDENTIFIERS = [
    {
        "@type": "PropertyValue",
        "propertyID": "CRM-MG",
        "value": "73889",
    },
    {
        "@type": "PropertyValue",
        "propertyID": "RQE",
        "value": "59057",
    },
    {
        "@type": "PropertyValue",
        "propertyID": "TEOT",
        "value": "19406",
    },
] as const;

export const PHYSICIAN_KNOWS_ABOUT = [
    "Cirurgia de coluna minimamente invasiva",
    "Endoscopia de coluna",
    "Hérnia de disco",
    "Bloqueio da coluna vertebral",
    "Infiltrações na coluna",
    "Rizotomia por radiofrequência",
    "Artroplastia cervical",
    "Artrodese da coluna",
    "Escoliose",
    "Tumores da coluna vertebral",
    "Dor lombar",
    "Estenose lombar",
] as const;

export function getPrimaryPhoneE164(): string {
    const raw = (env().whatsAppNumber || "5531996689572").replace(/[^0-9]/g, "");
    if (!raw) return "+5531996689572";
    return raw.startsWith("55") ? `+${raw}` : `+55${raw}`;
}

export function getPhysicianSameAs(): string[] {
    const urls = [
        env().instagramUrl || "https://www.instagram.com/drromulooliveiracoluna/",
        "https://www.doctoralia.com.br/perfil/romulo-oliveira-4",
        "https://share.google/F27SpSUiGQ6fDq7k4",
        "https://br.linkedin.com/in/r%C3%B4mulo-elias-de-oliveira-65945418a",
        "https://www.rededorsaoluiz.com.br/encontre-um-medico/perfil/romulo-elias-de-oliveira",
    ].filter((u): u is string => Boolean(u && u.trim()));

    return Array.from(new Set(urls));
}

export function buildPhysicianAffiliations(units: LocationUnit[] = []) {
    if (units.length === 0) {
        return [
            {
                "@type": "Hospital",
                "name": PRIMARY_UNIT.name,
                "url": PRIMARY_UNIT.websiteUrl,
            },
            {
                "@type": "Hospital",
                "name": "Hospital Mater Dei Betim",
                "url": "https://www.materdei.com.br/unidades/mater-dei-betim-contagem",
            },
        ];
    }

    // Garante que a unidade principal (Hospital Biocor - Nova Lima) apareça primeiro
    const sortedUnits = [...units].sort((a, b) => {
        const aPrimary = a.id === PRIMARY_UNIT.id || a.title.toLowerCase().includes("biocor");
        const bPrimary = b.id === PRIMARY_UNIT.id || b.title.toLowerCase().includes("biocor");
        if (aPrimary && !bPrimary) return -1;
        if (!aPrimary && bPrimary) return 1;
        return 0;
    });

    return sortedUnits.map((unit) => {
        const isHospital = /hospital|mater dei|biocor/i.test(unit.title);
        return {
            "@type": isHospital ? "Hospital" : "MedicalClinic",
            "name": unit.title,
            ...(unit.websiteUrl ? { "url": unit.websiteUrl } : {}),
            ...(unit.mapUrl ? { "hasMap": unit.mapUrl } : {}),
            "address": {
                "@type": "PostalAddress",
                "streetAddress": unit.address,
                "addressRegion": "MG",
                "addressCountry": "BR",
            },
            ...(unit.phone ? { "telephone": `+55${unit.phone.replace(/[^0-9]/g, "")}` } : {}),
        };
    });
}

export function buildPhysicianAuthorSchema(overrides?: {
    name?: string;
    jobTitle?: string;
}) {
    return {
        "@type": "Physician",
        "@id": PHYSICIAN_ID,
        "name": overrides?.name || "Dr. Rômulo Oliveira",
        "jobTitle": overrides?.jobTitle || "Especialista em Ortopedia e Cirurgia de Coluna",
        "medicalSpecialty": "Orthopedic",
        "identifier": PHYSICIAN_IDENTIFIERS,
        "url": `${SITE_URL}/#sobre`,
        "sameAs": getPhysicianSameAs(),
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
        "affiliation": [
            {
                "@type": "Hospital",
                "name": PRIMARY_UNIT.name,
                "url": PRIMARY_UNIT.websiteUrl,
            },
            {
                "@type": "Hospital",
                "name": "Hospital Mater Dei Betim",
                "url": "https://www.materdei.com.br/unidades/mater-dei-betim-contagem",
            },
        ],
        "knowsAbout": PHYSICIAN_KNOWS_ABOUT,
    };
}

export function buildPublisherSchema() {
    return {
        "@type": "Organization",
        "@id": ORGANIZATION_ID,
        "name": "Dr. Rômulo Oliveira - Cirurgia de Coluna",
        "url": SITE_URL,
    };
}

